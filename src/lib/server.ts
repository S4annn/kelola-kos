import "server-only";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { and, eq, inArray, isNull, like, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import {
  properties, ownerSettings, roomTypes, rooms, tenants, contracts, invoices, payments, expenses, tickets, notices, meters, members, activity, alerts, bookings,
  type Property, type Invoice, type Payment, type StaffPerms, type OwnerSettings,
} from "@/db/schema";
import { planEngine, todayIn, paidMap, addDays, type InvoiceLike, type PaymentLike, type ContractLike } from "@/lib/billing";
import { token } from "@/lib/crypto";
import { effectivePlan, TRIAL_DAYS } from "@/lib/plans";

export const today = () => todayIn("Asia/Jakarta");

export type SessionUser = { id: string; name?: string | null; email?: string | null; image?: string | null };
export async function requireUser(): Promise<SessionUser> {
  const s = await auth();
  if (!s?.user?.id) redirect("/masuk");
  return s.user as SessionUser;
}

export async function getSettings(userId: string): Promise<OwnerSettings> {
  const [s] = await db.select().from(ownerSettings).where(eq(ownerSettings.userId, userId));
  if (s) return s;
  await db.insert(ownerSettings).values({ userId, trialUntil: addDays(today(), TRIAL_DAYS - 1) }).onConflictDoNothing();
  const [n] = await db.select().from(ownerSettings).where(eq(ownerSettings.userId, userId));
  return n;
}

export const ALL_PERMS: StaffPerms = { checkin: true, payment: true, billing: true, expense: true, finance: true, rooms: true, tickets: true, notices: true };
export const DEFAULT_STAFF_PERMS: StaffPerms = { checkin: true, payment: true, billing: false, expense: true, finance: false, rooms: false, tickets: true, notices: true };
export const PERM_LABEL: Record<keyof StaffPerms, string> = {
  checkin: "Check-in, keluar kos, dan ubah data penghuni",
  payment: "Catat pembayaran tunai dan transfer",
  billing: "Tambah tagihan, potongan, hapus denda, batalkan tagihan",
  expense: "Catat pengeluaran",
  finance: "Lihat laporan keuangan",
  rooms: "Kelola kamar dan tipe kamar",
  tickets: "Kelola laporan perbaikan",
  notices: "Buat pengumuman",
};

export type Access = { prop: Property; role: "owner" | "staff"; perms: StaffPerms; label: string };

/** Semua kos yang bisa diakses pengguna: miliknya sendiri dan yang menugaskannya sebagai penjaga. */
export async function accessibleProps(user: SessionUser): Promise<Access[]> {
  const owned = await db.select().from(properties).where(eq(properties.ownerId, user.id)).orderBy(properties.createdAt);
  let staff: Access[] = [];
  if (user.email) {
    const email = user.email.toLowerCase();
    const ms = await db.select().from(members).where(and(eq(members.email, email), eq(members.active, true)));
    const unbound = ms.filter((m) => !m.userId);
    if (unbound.length) await db.update(members).set({ userId: user.id }).where(and(eq(members.email, email), isNull(members.userId)));
    const ids = ms.map((m) => m.propertyId);
    if (ids.length) {
      const ps = await db.select().from(properties).where(inArray(properties.id, ids));
      staff = ps.filter((p) => p.ownerId !== user.id).map((p) => { const m = ms.find((x) => x.propertyId === p.id)!; return { prop: p, role: "staff" as const, perms: m.perms, label: m.name }; });
    }
  }
  return [...owned.map((p) => ({ prop: p, role: "owner" as const, perms: ALL_PERMS, label: "" })), ...staff];
}

/** Pengguna + kos aktif + peran. Mengarahkan ke /app/mulai bila belum punya akses ke kos mana pun. */
export async function requireProp() {
  const user = await requireUser();
  const settings = await getSettings(user.id);
  const list = await accessibleProps(user);
  if (!list.length) redirect("/app/mulai");
  const active = list.find((a) => a.prop.id === settings.activePropertyId) || list[0];
  const ownerSet = active.role === "owner" ? settings : await getSettings(active.prop.ownerId);
  const plan = effectivePlan(ownerSet, today());
  const can = (k: keyof StaffPerms) => active.role === "owner" || Boolean(active.perms[k]);
  return { user, settings, ownerSettings: ownerSet, props: list.map((a) => a.prop), access: list, prop: active.prop, role: active.role, perms: active.perms, can, plan };
}
export type Ctx = Awaited<ReturnType<typeof requireProp>>;

/** Jumlah kamar di semua kos milik seorang pemilik (untuk batas paket). */
export async function ownerRoomCount(ownerId: string) {
  const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(rooms).innerJoin(properties, eq(properties.id, rooms.propertyId)).where(eq(properties.ownerId, ownerId));
  return Number(n);
}

/** Pastikan entitas milik kos aktif; bila tidak, arahkan keluar tanpa membocorkan apa pun. */
export function own<T extends { propertyId: string | null } | undefined>(row: T, prop: Property): NonNullable<T> {
  if (!row || row.propertyId !== prop.id) redirect("/app?e=notfound");
  return row as NonNullable<T>;
}

/** Catat aktivitas untuk log dan pendeteksi kejanggalan. */
export async function logActivity(ctx: Pick<Ctx, "prop" | "user" | "role" | "access">, action: string, summary: string, extra: { entity?: string; entityId?: string; amount?: number } = {}) {
  await db.insert(activity).values({
    propertyId: ctx.prop.id, actorId: ctx.user.id, actorName: (ctx.role === "staff" && ctx.access?.find((a) => a.prop.id === ctx.prop.id)?.label) || ctx.user.name || ctx.user.email || "", role: ctx.role, action, summary, ...extra,
  });
}

export async function loadAll(propertyId: string) {
  const w = <T extends { propertyId: unknown }>(t: T) => eq((t as unknown as typeof rooms).propertyId, propertyId);
  const [types, roomRows, tenantRows, contractRows, invoiceRows, paymentRows, expenseRows, ticketRows, noticeRows, meterRows, memberRows, alertRows, bookingRows] = await Promise.all([
    db.select().from(roomTypes).where(w(roomTypes)),
    db.select().from(rooms).where(w(rooms)),
    db.select().from(tenants).where(w(tenants)),
    db.select().from(contracts).where(w(contracts)),
    db.select().from(invoices).where(w(invoices)),
    db.select().from(payments).where(w(payments)),
    db.select().from(expenses).where(w(expenses)),
    db.select().from(tickets).where(w(tickets)),
    db.select().from(notices).where(w(notices)),
    db.select().from(meters).where(w(meters)),
    db.select().from(members).where(w(members)),
    db.select().from(alerts).where(w(alerts)),
    db.select().from(bookings).where(w(bookings)),
  ]);
  const paid = paidMap(paymentRows as PaymentLike[]);
  return {
    types, rooms: roomRows, tenants: tenantRows, contracts: contractRows, invoices: invoiceRows, payments: paymentRows,
    expenses: expenseRows, tickets: ticketRows, notices: noticeRows, meters: meterRows, members: memberRows, alerts: alertRows, bookings: bookingRows, paid,
  };
}
export type All = Awaited<ReturnType<typeof loadAll>>;

/** Nomor berurutan per kos per bulan, misalnya INV-202612-007. */
export async function numberer(propertyId: string, prefix: "INV" | "KW") {
  const t = today();
  const pre = `${prefix}-${t.slice(0, 4)}${t.slice(5, 7)}-`;
  const table = prefix === "INV" ? invoices : payments;
  const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(table).where(and(eq(table.propertyId, propertyId), like(table.no, `${pre}%`)));
  let i = Number(n);
  return () => pre + String(++i).padStart(3, "0");
}

/** Jalankan aturan harian (tagihan baru, denda, saldo) untuk satu kos. Aman dijalankan berulang. */
export async function runEngine(prop: Property) {
  const [cs, is, ps, rs] = await Promise.all([
    db.select().from(contracts).where(and(eq(contracts.propertyId, prop.id), eq(contracts.status, "active"))),
    db.select().from(invoices).where(eq(invoices.propertyId, prop.id)),
    db.select().from(payments).where(eq(payments.propertyId, prop.id)),
    db.select({ id: rooms.id, number: rooms.number }).from(rooms).where(eq(rooms.propertyId, prop.id)),
  ]);
  const nextNo = await numberer(prop.id, "INV");
  const plan = planEngine({
    rules: prop, contracts: cs as ContractLike[], invoices: is as InvoiceLike[], payments: ps as PaymentLike[],
    roomNo: (id) => rs.find((r) => r.id === id)?.number || "", nextNo, today: today(),
  });
  const ops = [
    ...plan.created.map((i) => db.insert(invoices).values({ ...i, payToken: token() }).onConflictDoNothing()),
    ...plan.updatedInvoices.map((i) => db.update(invoices).set({ items: i.items }).where(eq(invoices.id, i.id))),
    ...plan.updatedPayments.map((p) => db.update(payments).set({ alloc: p.alloc }).where(eq(payments.id, p.id))),
  ];
  if (ops.length) await db.batch(ops as [typeof ops[number], ...typeof ops]);
  return plan.created.length;
}

/** Pesan singkat untuk ditampilkan setelah redirect. */
export async function flash(message: string, tone: "ok" | "error" = "ok") {
  (await cookies()).set("flash", JSON.stringify({ message, tone, at: Date.now() }), { path: "/", maxAge: 20, sameSite: "lax" });
}

export type { Invoice, Payment };
