"use server";
import { redirect } from "next/navigation";
import { and, eq, desc, gte } from "drizzle-orm";
import { db } from "@/db";
import { activity, bookings, contracts, gatewayOrders, properties, roomTypes, tenants, tickets } from "@/db/schema";
import { addDays, toInt } from "@/lib/billing";
import { ownerKeysForProperty } from "@/lib/gateway";
import { createSnap } from "@/lib/midtrans";
import { baseUrl } from "@/lib/messages";
import { token as rnd } from "@/lib/crypto";
import { today } from "@/lib/server";
import { effectivePlan } from "@/lib/plans";
import { getSettings } from "@/lib/server";

const s = (fd: FormData, k: string, max = 300) => String(fd.get(k) ?? "").trim().slice(0, max);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));

async function tenantByToken(t: string) {
  const [tn] = await db.select().from(tenants).where(eq(tenants.portalToken, t));
  if (!tn) redirect("/");
  const [c] = await db.select().from(contracts).where(and(eq(contracts.tenantId, tn.id), eq(contracts.status, "active")));
  return { tn, c };
}

/** Penghuni melaporkan kerusakan dari portal. Maksimal 5 laporan per hari. */
export async function tenantReport(fd: FormData) {
  const t = s(fd, "token");
  const { tn, c } = await tenantByToken(t);
  const title = s(fd, "title", 120);
  if (!title || !c) redirect(`/p/${t}?gagal=laporan`);
  const recent = await db.select({ id: tickets.id }).from(tickets).where(and(eq(tickets.tenantId, tn.id), gte(tickets.createdAt, today())));
  if (recent.length >= 5) redirect(`/p/${t}?gagal=batas`);
  const urg = s(fd, "urgency");
  await db.insert(tickets).values({ propertyId: tn.propertyId, roomId: c!.roomId, tenantId: tn.id, source: "tenant", title, description: s(fd, "description", 1000), urgency: urg === "high" ? "high" : "normal", createdAt: today(), log: [{ d: today(), s: "new", n: `Dilaporkan ${tn.name} lewat portal` }] });
  await db.insert(activity).values({ propertyId: tn.propertyId, actorName: tn.name, role: "tenant", action: "tenant_report", summary: `melaporkan kerusakan: ${title}`, entity: "tenant", entityId: tn.id });
  redirect(`/p/${t}?ok=laporan#perbaikan`);
}

/** Penghuni mengajukan rencana keluar. Pemilik yang menyetujui. */
export async function tenantMoveOut(fd: FormData) {
  const t = s(fd, "token");
  const { tn, c } = await tenantByToken(t);
  const date = s(fd, "date");
  if (!c || !isDate(date) || date < today()) redirect(`/p/${t}?gagal=keluar`);
  await db.update(contracts).set({ noticeRequest: { date, at: new Date().toISOString(), note: s(fd, "note", 300) } }).where(eq(contracts.id, c!.id));
  await db.insert(activity).values({ propertyId: tn.propertyId, actorName: tn.name, role: "tenant", action: "notice_request", summary: `mengajukan keluar tanggal ${date}`, entity: "tenant", entityId: tn.id });
  redirect(`/p/${t}?ok=keluar`);
}

/** Calon penghuni booking dari halaman publik kos. */
export async function createBooking(fd: FormData) {
  const slug = s(fd, "slug");
  const [p] = await db.select().from(properties).where(eq(properties.slug, slug));
  if (!p || !p.isPublic) redirect("/");
  if (s(fd, "website")) redirect(`/kos/${slug}`); // jebakan bot
  const plan = effectivePlan(await getSettings(p.ownerId), today());
  if (!plan.def.features.booking) redirect(`/kos/${slug}?gagal=tutup`);
  const name = s(fd, "name", 80), phone = s(fd, "phone", 30).replace(/[^\d+]/g, ""), moveIn = s(fd, "moveIn");
  const months = Math.min(12, Math.max(1, toInt(fd.get("months")) || 1));
  if (!name || phone.length < 9 || !isDate(moveIn) || moveIn < today()) redirect(`/kos/${slug}?gagal=data#booking`);
  const typeId = s(fd, "typeId");
  if (typeId) { const [t] = await db.select().from(roomTypes).where(eq(roomTypes.id, typeId)); if (!t || t.propertyId !== p.id) redirect(`/kos/${slug}`); }
  const dup = await db.select({ id: bookings.id }).from(bookings).where(and(eq(bookings.propertyId, p.id), eq(bookings.phone, phone), gte(bookings.createdAt, addDays(today(), -1))));
  if (dup.length >= 3) redirect(`/kos/${slug}?gagal=batas#booking`);
  const [b] = await db.insert(bookings).values({ propertyId: p.id, typeId: typeId || null, name, phone, email: s(fd, "email", 120), moveIn, months, note: s(fd, "note", 500), dpAmount: p.dpAmount }).returning();
  await db.insert(activity).values({ propertyId: p.id, actorName: name, role: "tenant", action: "booking_new", summary: `booking dari halaman publik, masuk ${moveIn}` });
  redirect(`/kos/${slug}/b/${b.token}`);
}

/** Bayar DP booking lewat Midtrans. */
export async function payBookingDp(fd: FormData) {
  const tok = s(fd, "token");
  const [b] = await db.select().from(bookings).where(eq(bookings.token, tok));
  if (!b) redirect("/");
  const [p] = await db.select().from(properties).where(eq(properties.id, b.propertyId));
  const back = `/kos/${p.slug}/b/${tok}`;
  if (b.dpPaid || !b.dpAmount || b.status === "rejected" || b.status === "cancelled") redirect(back);
  const keys = await ownerKeysForProperty(p.id);
  if (!keys?.serverKey) redirect(`${back}?gagal=nonaktif`);
  const [pending] = await db.select().from(gatewayOrders).where(and(eq(gatewayOrders.bookingId, b.id), eq(gatewayOrders.status, "pending"))).orderBy(desc(gatewayOrders.createdAt)).limit(1);
  if (pending?.redirectUrl && Date.now() - Date.parse(pending.createdAt) < 20 * 3600 * 1000) redirect(pending.redirectUrl);
  const orderId = `JK-DP-${Date.now().toString(36)}-${rnd(4)}`.slice(0, 50);
  const base = await baseUrl();
  let url = "";
  try {
    const snap = await createSnap(keys!.serverKey!, keys!.production, {
      orderId, amount: b.dpAmount, customer: { name: b.name, phone: b.phone, email: b.email },
      items: [{ id: "DP", name: `DP booking ${p.name}`, price: b.dpAmount, quantity: 1 }], finishUrl: `${base}${back}`,
    });
    url = snap.redirectUrl;
  } catch (e) {
    console.error("dp snap", e);
    redirect(`${back}?gagal=midtrans`);
  }
  await db.insert(gatewayOrders).values({ orderId, kind: "booking", bookingId: b.id, propertyId: p.id, amount: b.dpAmount, redirectUrl: url });
  redirect(url);
}
