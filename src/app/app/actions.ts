"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  properties, ownerSettings, roomTypes, rooms, tenants, contracts, invoices, payments, expenses, tickets, notices, meters, gatewayOrders,
  members, alerts, handovers, bookings, type StaffPerms,
} from "@/db/schema";
import { requireProp, requireUser, own, flash, today, runEngine, numberer, loadAll, logActivity, accessibleProps, getSettings, ownerRoomCount, DEFAULT_STAFF_PERMS, type Ctx } from "@/lib/server";
import { PLANS, yearlyPrice, type Tier } from "@/lib/plans";
import { createSnap } from "@/lib/midtrans";
import { baseUrl } from "@/lib/messages";
import { runDetector } from "@/lib/detector";
import { recordPaymentCore } from "@/lib/payments";
import {
  firstInvoicePlan, rentInvoiceId, checkoutSummary, leftOf, depositItem, unpaidDeposit, paidMap, addDays, total,
  type InvoiceLike, type PaymentLike, type ContractLike, type Item, DEFAULT_TEMPLATES, toInt,
} from "@/lib/billing";
import { encrypt, token } from "@/lib/crypto";
import { seedDemo } from "@/lib/demo";
import { checkGowaUrl, gowaConf, gowaSend, gowaStatus, STAGE_OPTIONS } from "@/lib/whatsapp";
import { runReminders } from "@/lib/reminders";

/* ---------- pembaca formulir ---------- */
const s = (fd: FormData, k: string, max = 300) => String(fd.get(k) ?? "").trim().slice(0, max);
const n = (fd: FormData, k: string) => toInt(fd.get(k));
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
async function fail(message: string, to: string): Promise<never> {
  await flash(message, "error");
  redirect(to);
}
/** Pastikan pengguna boleh melakukan tindakan ini di kos aktif. */
async function guard(perm: keyof StaffPerms | "owner" | "any", back = "/app"): Promise<Ctx> {
  const ctx = await requireProp();
  const ok = perm === "any" || (perm === "owner" ? ctx.role === "owner" : ctx.can(perm));
  if (!ok) await fail("Kamu tidak punya izin untuk tindakan ini. Minta pemilik kos menambahkan izinnya.", back);
  return ctx;
}
const log = (ctx: Ctx, action: string, summary: string, extra: { entity?: string; entityId?: string; amount?: number } = {}) => logActivity(ctx, action, summary, extra);
async function done(message: string, to: string): Promise<never> {
  revalidatePath("/app", "layout");
  await flash(message);
  redirect(to);
}

/* ---------- kos ---------- */
export async function createProperty(fd: FormData) {
  const user = await requireUser();
  const name = s(fd, "name", 80);
  if (!name) await fail("Isi nama kos.", "/app/mulai");
  const [p] = await db.insert(properties).values({ ownerId: user.id, name, address: s(fd, "address"), gender: s(fd, "gender") || "campur" }).returning();
  await db.insert(ownerSettings).values({ userId: user.id, activePropertyId: p.id }).onConflictDoUpdate({ target: ownerSettings.userId, set: { activePropertyId: p.id } });
  await done("Kos dibuat. Sekarang tambahkan tipe kamar.", "/app/kamar/tipe");
}

export async function createDemo() {
  const user = await requireUser();
  const id = await seedDemo(user.id);
  await db.insert(ownerSettings).values({ userId: user.id, activePropertyId: id }).onConflictDoUpdate({ target: ownerSettings.userId, set: { activePropertyId: id } });
  await done("Kos contoh dibuat. Semua nama dan angka di dalamnya bukan data asli.", "/app");
}

export async function switchProperty(fd: FormData) {
  const user = await requireUser();
  const id = s(fd, "id");
  const list = await accessibleProps(user);
  await getSettings(user.id);
  if (list.some((a) => a.prop.id === id)) await db.update(ownerSettings).set({ activePropertyId: id }).where(eq(ownerSettings.userId, user.id));
  revalidatePath("/app", "layout");
  redirect("/app");
}

export async function updateProperty(fd: FormData) {
  const ctx = await guard("owner");
  const { prop } = ctx;
  const lateType = s(fd, "lateType");
  await db.update(properties).set({
    name: s(fd, "name", 80) || prop.name,
    address: s(fd, "address"),
    phone: s(fd, "phone", 30),
    gender: s(fd, "gender") || "campur",
    bank: s(fd, "bank", 200),
    elecRate: n(fd, "elecRate"),
    waterRate: n(fd, "waterRate"),
    dueMode: s(fd, "dueMode") === "fixed" ? "fixed" : "move_in",
    dueDay: Math.min(31, Math.max(1, n(fd, "dueDay") || 1)),
    graceDays: Math.min(60, n(fd, "graceDays")),
    lateType: lateType === "flat" || lateType === "per_day" ? lateType : "none",
    lateValue: n(fd, "lateValue"),
    lateCap: n(fd, "lateCap"),
    noticeRule: fd.get("noticeRule") === "on",
    rules: s(fd, "rules", 3000),
  }).where(eq(properties.id, prop.id));
  const [fresh] = await db.select().from(properties).where(eq(properties.id, prop.id));
  await runEngine(fresh);
  await done("Pengaturan kos disimpan.", "/app/pengaturan");
}

export async function deleteProperty(fd: FormData) {
  const ctx = await guard("owner");
  const { prop, user } = ctx;
  if (s(fd, "confirm") !== prop.name) await fail("Nama kos yang diketik tidak cocok.", "/app/pengaturan");
  await db.delete(properties).where(and(eq(properties.id, prop.id), eq(properties.ownerId, user.id)));
  await db.update(ownerSettings).set({ activePropertyId: null }).where(eq(ownerSettings.userId, user.id));
  await done(`${prop.name} dan seluruh datanya sudah dihapus.`, "/app");
}

/* ---------- tipe & kamar ---------- */
export async function saveType(fd: FormData) {
  const ctx = await guard("rooms");
  const { prop } = ctx;
  const id = s(fd, "id");
  const price = n(fd, "price");
  if (!s(fd, "name") || !price) await fail("Isi nama tipe dan harga bulanan.", id ? `/app/kamar/tipe?edit=${id}` : "/app/kamar/tipe");
  const values = {
    name: s(fd, "name", 60), price, deposit: fd.get("deposit") === "" ? price : n(fd, "deposit"),
    p3: n(fd, "p3"), p6: n(fd, "p6"), p12: n(fd, "p12"), facilities: s(fd, "facilities", 300),
  };
  if (id) {
    const [t] = await db.select().from(roomTypes).where(eq(roomTypes.id, id));
    own(t, prop);
    await db.update(roomTypes).set(values).where(eq(roomTypes.id, id));
  } else await db.insert(roomTypes).values({ ...values, propertyId: prop.id });
  const roomCount = (await db.select({ id: rooms.id }).from(rooms).where(eq(rooms.propertyId, prop.id))).length;
  await done("Tipe kamar disimpan.", roomCount ? "/app/kamar/tipe" : "/app/kamar/tambah");
}

export async function deleteType(fd: FormData) {
  const ctx = await guard("rooms");
  const { prop } = ctx;
  const [t] = await db.select().from(roomTypes).where(eq(roomTypes.id, s(fd, "id")));
  own(t, prop);
  const used = await db.select({ id: rooms.id }).from(rooms).where(eq(rooms.typeId, t.id));
  if (used.length) await fail(`Tipe ini masih dipakai ${used.length} kamar. Pindahkan kamarnya ke tipe lain dulu.`, "/app/kamar/tipe");
  await db.delete(roomTypes).where(eq(roomTypes.id, t.id));
  await done("Tipe kamar dihapus.", "/app/kamar/tipe");
}

export async function addRooms(fd: FormData) {
  const ctx = await guard("rooms");
  const { prop } = ctx;
  const typeId = s(fd, "typeId");
  const [t] = await db.select().from(roomTypes).where(eq(roomTypes.id, typeId));
  own(t, prop);
  let nums: string[] = [];
  const list = s(fd, "list", 2000);
  if (list) nums = list.split(/[,;\n]+/).map((x) => x.trim().slice(0, 12)).filter(Boolean);
  else {
    const a = n(fd, "from"), b = n(fd, "to") || a;
    if (!a || b < a || b - a > 300) await fail("Isi rentang nomor kamar yang benar, maksimal 300 kamar sekali tambah.", "/app/kamar/tambah");
    for (let i = a; i <= b; i++) nums.push(String(i));
  }
  const have = new Set((await db.select({ number: rooms.number }).from(rooms).where(eq(rooms.propertyId, prop.id))).map((r) => r.number));
  const fresh = [...new Set(nums)].filter((x) => !have.has(x));
  const used = await ownerRoomCount(prop.ownerId);
  if (used + fresh.length > ctx.plan.def.maxRooms) await fail(`Paket ${ctx.plan.trial ? "uji coba" : ctx.plan.def.name} maksimal ${ctx.plan.def.maxRooms} kamar untuk semua kos. Sekarang ${used} kamar.`, ctx.role === "owner" ? "/app/langganan" : "/app/kamar");
  if (fresh.length) await db.insert(rooms).values(fresh.map((number) => ({ propertyId: prop.id, typeId, number, floor: Math.max(0, n(fd, "floor")) })));
  await done(fresh.length ? `${fresh.length} kamar ditambahkan.` : "Semua nomor itu sudah ada.", "/app/kamar");
}

export async function updateRoom(fd: FormData) {
  const ctx = await guard("rooms");
  const { prop } = ctx;
  const [r] = await db.select().from(rooms).where(eq(rooms.id, s(fd, "id")));
  own(r, prop);
  const number = s(fd, "number", 12);
  const status = s(fd, "status") as "vacant" | "maintenance" | "inactive";
  if (!number) await fail("Isi nomor kamar.", `/app/kamar/${r.id}`);
  const [occupied] = await db.select({ id: contracts.id }).from(contracts).where(and(eq(contracts.roomId, r.id), eq(contracts.status, "active")));
  if (occupied && status === "inactive") await fail("Kamar masih terisi, jadi tidak bisa dibuat tidak disewakan.", `/app/kamar/${r.id}`);
  const [dupe] = await db.select({ id: rooms.id }).from(rooms).where(and(eq(rooms.propertyId, prop.id), eq(rooms.number, number)));
  if (dupe && dupe.id !== r.id) await fail(`Nomor ${number} sudah dipakai kamar lain.`, `/app/kamar/${r.id}`);
  const [t] = await db.select().from(roomTypes).where(eq(roomTypes.id, s(fd, "typeId")));
  const newStatus = ["vacant", "maintenance", "inactive"].includes(status) ? status : "vacant";
  if (newStatus !== r.status) await log(ctx, "room_status", `Kamar ${r.number}: ${r.status} menjadi ${newStatus}`, { entity: "room", entityId: r.id });
  if (r.priceOverride !== n(fd, "priceOverride")) await log(ctx, "room_price", `Kamar ${r.number}: harga khusus menjadi Rp ${n(fd, "priceOverride").toLocaleString("id-ID")}`, { entity: "room", entityId: r.id });
  await db.update(rooms).set({
    statusSince: newStatus !== r.status ? today() : r.statusSince,
    number, floor: Math.max(0, n(fd, "floor")), typeId: t && t.propertyId === prop.id ? t.id : r.typeId,
    priceOverride: n(fd, "priceOverride"), status: ["vacant", "maintenance", "inactive"].includes(status) ? status : "vacant",
  }).where(eq(rooms.id, r.id));
  await done("Kamar disimpan.", `/app/kamar/${r.id}`);
}

export async function deleteRoom(fd: FormData) {
  const ctx = await guard("rooms");
  const { prop } = ctx;
  const [r] = await db.select().from(rooms).where(eq(rooms.id, s(fd, "id")));
  own(r, prop);
  const [any] = await db.select({ id: contracts.id }).from(contracts).where(eq(contracts.roomId, r.id));
  if (any) await fail("Kamar ini punya riwayat penghuni, jadi tidak bisa dihapus. Ubah statusnya menjadi tidak disewakan.", `/app/kamar/${r.id}`);
  await db.delete(rooms).where(eq(rooms.id, r.id));
  await done(`Kamar ${r.number} dihapus.`, "/app/kamar");
}

/* ---------- penghuni ---------- */
export async function checkin(fd: FormData) {
  const ctx = await guard("checkin");
  const { prop } = ctx;
  const back = "/app/checkin";
  const [r] = await db.select().from(rooms).where(eq(rooms.id, s(fd, "roomId")));
  own(r, prop);
  const [busy] = await db.select({ id: contracts.id }).from(contracts).where(and(eq(contracts.roomId, r.id), eq(contracts.status, "active")));
  if (busy || r.status !== "vacant") await fail(`Kamar ${r.number} tidak tersedia.`, back);
  const name = s(fd, "name", 80), start = s(fd, "start"), price = n(fd, "price"), months = Math.round(n(fd, "months"));
  if (!name) await fail("Isi nama penghuni.", back);
  if (!isDate(start)) await fail("Isi tanggal masuk.", back);
  if (!price) await fail("Isi harga sewa.", back);
  if (months < 1 || months > 12) await fail("Pilih lama sewa 1 sampai 12 bulan.", back);
  const existing = fd.get("existing") === "on";
  const deposit = n(fd, "deposit");
  const [t] = await db.insert(tenants).values({
    propertyId: prop.id, name, phone: s(fd, "phone", 30), email: s(fd, "email", 120), job: s(fd, "job", 80), origin: s(fd, "origin", 80),
    plate: s(fd, "plate", 20), emName: s(fd, "emName", 80), emPhone: s(fd, "emPhone", 30), notes: s(fd, "notes", 1000),
  }).returning();
  const fixed = prop.dueMode === "fixed" && months === 1;
  const c: ContractLike = {
    id: crypto.randomUUID(), propertyId: prop.id, tenantId: t.id, roomId: r.id, start, months, price, deposit,
    dueDay: fixed ? prop.dueDay : Number(start.slice(8, 10)), status: "active", depositHeld: existing ? deposit : 0, endDate: null,
  };
  await db.insert(contracts).values(c);
  const plan = firstInvoicePlan(c, { existingTenant: existing, currentPaid: fd.get("currentPaid") === "on", today: today(), roomNo: r.number });
  const no = (await numberer(prop.id, "INV"))();
  const invId = rentInvoiceId(c.id, plan.start);
  await db.insert(invoices).values({
    id: invId, propertyId: prop.id, contractId: c.id, tenantId: t.id, roomId: r.id, no, type: "rent",
    periodStart: plan.start, periodEnd: plan.end, due: plan.due, items: plan.items, payToken: token(),
  });
  await log(ctx, "checkin", `${name} check-in kamar ${r.number}, Rp ${price.toLocaleString("id-ID")} per ${months} bulan`, { entity: "tenant", entityId: t.id, amount: price });
  const [rt] = r.typeId ? await db.select().from(roomTypes).where(eq(roomTypes.id, r.typeId)) : [];
  const listPrice = (r.priceOverride || rt?.price || 0) * months;
  if (listPrice && price < listPrice * 0.9) await log(ctx, "price_below", `${name} kamar ${r.number}: Rp ${price.toLocaleString("id-ID")}, harga kamar Rp ${listPrice.toLocaleString("id-ID")}`, { entity: "tenant", entityId: t.id, amount: listPrice - price });
  const bookingId = s(fd, "bookingId");
  if (bookingId) {
    const [b] = await db.select().from(bookings).where(eq(bookings.id, bookingId));
    if (b && b.propertyId === prop.id && b.status !== "converted") {
      await db.update(bookings).set({ status: "converted", tenantId: t.id }).where(eq(bookings.id, b.id));
      if (b.dpPaid > 0) await recordPaymentCore({ propertyId: prop.id, tenantId: t.id, amount: b.dpPaid, date: today(), method: "online", note: "DP booking online", first: invId, gatewayRef: `dp-${b.id}` });
    }
  }
  await runEngine(prop);
  await done(`${name} sudah check-in di kamar ${r.number}. Tagihan pertama dibuat.`, `/app/tagihan/${invId}`);
}

export async function updateTenant(fd: FormData) {
  const ctx = await guard("checkin");
  const { prop } = ctx;
  const [t] = await db.select().from(tenants).where(eq(tenants.id, s(fd, "id")));
  own(t, prop);
  if (!s(fd, "name")) await fail("Isi nama penghuni.", `/app/penghuni/${t.id}/ubah`);
  await log(ctx, "edit_tenant", `Data ${t.name} diubah`, { entity: "tenant", entityId: t.id });
  await db.update(tenants).set({
    name: s(fd, "name", 80), phone: s(fd, "phone", 30), email: s(fd, "email", 120), job: s(fd, "job", 80), origin: s(fd, "origin", 80),
    plate: s(fd, "plate", 20), emName: s(fd, "emName", 80), emPhone: s(fd, "emPhone", 30), notes: s(fd, "notes", 1000),
  }).where(eq(tenants.id, t.id));
  await done("Data penghuni disimpan.", `/app/penghuni/${t.id}`);
}

export async function setMoveOut(fd: FormData) {
  const ctx = await guard("checkin");
  const { prop } = ctx;
  const [c] = await db.select().from(contracts).where(eq(contracts.id, s(fd, "id")));
  own(c, prop);
  if (fd.get("cancel")) {
    await db.update(contracts).set({ endDate: null, noticeDate: null }).where(eq(contracts.id, c.id));
    await runEngine(prop);
    await done("Rencana keluar dibatalkan.", `/app/penghuni/${c.tenantId}`);
  }
  const date = s(fd, "date");
  if (!isDate(date)) await fail("Isi tanggal keluar.", `/app/penghuni/${c.tenantId}`);
  await db.update(contracts).set({ endDate: date, noticeDate: c.noticeDate || c.noticeRequest?.at.slice(0, 10) || today() }).where(eq(contracts.id, c.id));
  await log(ctx, "move_out_plan", `Rencana keluar ${date}`, { entity: "tenant", entityId: c.tenantId });
  await done("Rencana keluar disimpan. Tagihan setelah tanggal itu tidak akan dibuat.", `/app/penghuni/${c.tenantId}`);
}

export async function checkout(fd: FormData) {
  const ctx = await guard("checkin");
  const { prop } = ctx;
  const [c] = await db.select().from(contracts).where(eq(contracts.id, s(fd, "id")));
  own(c, prop);
  const back = `/app/penghuni/${c.tenantId}/keluar`;
  if (c.status !== "active") await fail("Penghuni ini sudah keluar.", `/app/penghuni/${c.tenantId}`);
  const date = s(fd, "date");
  if (!isDate(date)) await fail("Isi tanggal keluar.", back);
  const all = await loadAll(prop.id);
  const invs = all.invoices as InvoiceLike[];
  const paid = all.paid;
  // batalkan tagihan sewa setelah tanggal keluar yang belum dibayar
  const voids = invs.filter((i) => i.contractId === c.id && i.status !== "void" && i.type === "rent" && i.periodStart > date && !(paid.get(i.id) || 0));
  // hapus bagian deposit yang belum dibayar
  const trims = invs.filter((i) => i.contractId === c.id && !voids.includes(i) && unpaidDeposit(i, paid) > 0);
  const dep0 = checkoutSummary(c as ContractLike, invs, paid, date, 0).dep;
  const ded: Item[] = [];
  if (n(fd, "dmg")) ded.push({ kind: "charge", desc: "Kerusakan" + (s(fd, "dmgNote") ? ": " + s(fd, "dmgNote", 120) : ""), amount: n(fd, "dmg") });
  if (n(fd, "clean")) ded.push({ kind: "charge", desc: "Biaya kebersihan", amount: n(fd, "clean") });
  if (n(fd, "etc")) ded.push({ kind: "charge", desc: "Potongan lain" + (s(fd, "etcNote") ? ": " + s(fd, "etcNote", 120) : ""), amount: n(fd, "etc") });
  if (fd.get("penalty") === "on" && dep0 > 0) ded.push({ kind: "charge", desc: "Keluar tanpa pemberitahuan 30 hari (50% deposit)", amount: Math.round(dep0 * 0.5) });

  const ops = [
    ...voids.map((i) => db.update(invoices).set({ status: "void", voidReason: "Penghuni keluar" }).where(eq(invoices.id, i.id))),
    ...trims.map((i) => {
      const u = unpaidDeposit(i, paid);
      const items = i.items.map((x) => (x === depositItem(i) ? { ...x, amount: x.amount - u, desc: x.desc + ", bagian yang belum dibayar dihapus saat keluar" } : x));
      return db.update(invoices).set({ items }).where(eq(invoices.id, i.id));
    }),
  ];
  if (ops.length) await db.batch(ops as [typeof ops[number], ...typeof ops]);
  if (ded.length) {
    const no = (await numberer(prop.id, "INV"))();
    await db.insert(invoices).values({ id: crypto.randomUUID(), propertyId: prop.id, contractId: c.id, tenantId: c.tenantId, roomId: c.roomId, no, type: "checkout", due: date, items: ded, payToken: token() });
  }
  // saldo lebih bayar dipakai lebih dulu untuk tunggakan dan potongan
  await runEngine(prop);
  const after = await loadAll(prop.id);
  const tenantPays = after.payments.filter((p) => p.tenantId === c.tenantId && p.status !== "reversed");
  const credit = tenantPays.reduce((x, p) => x + Math.max(0, leftOf(p as PaymentLike)), 0);
  const sum = checkoutSummary(c as ContractLike, after.invoices as InvoiceLike[], after.paid, date, 0, credit);
  if (sum.used > 0) await recordPaymentCore({ propertyId: prop.id, tenantId: c.tenantId, amount: sum.used, date, method: "deposit", note: "Potong deposit saat keluar" });
  // sisa saldo lebih bayar ditandai dikembalikan supaya tidak terpakai lagi
  const refundOps = tenantPays.filter((p) => leftOf(p as PaymentLike) > 0).map((p) => db.update(payments).set({ alloc: [...p.alloc, { inv: "refund", amt: leftOf(p as PaymentLike) }] }).where(eq(payments.id, p.id)));
  if (refundOps.length) await db.batch(refundOps as [typeof refundOps[number], ...typeof refundOps]);
  await db.update(contracts).set({ status: "ended", endDate: date, checkout: { dep: sum.dep, used: sum.used, refund: sum.refund, owe: sum.still, date, credit } }).where(eq(contracts.id, c.id));
  await log(ctx, sum.refund > 0 ? "checkout_refund" : "checkout", `Penghuni keluar ${date}, dikembalikan Rp ${sum.refund.toLocaleString("id-ID")}`, { entity: "tenant", entityId: c.tenantId, amount: sum.refund });
  await done(
    sum.still > 0 ? `Penghuni sudah keluar. Masih ada kewajiban yang belum dibayar.` : `Penghuni sudah keluar. Kembalikan Rp ${sum.refund.toLocaleString("id-ID")} ke penghuni.`,
    `/app/penghuni/${c.tenantId}`,
  );
}

/* ---------- tagihan & pembayaran ---------- */
export async function recordPayment(fd: FormData) {
  const ctx = await guard("payment");
  const { prop, user } = ctx;
  const [t] = await db.select().from(tenants).where(eq(tenants.id, s(fd, "tenantId")));
  own(t, prop);
  const amount = n(fd, "amount"), date = s(fd, "date"), method = s(fd, "method");
  const back = `/app/bayar?tenant=${t.id}`;
  if (!amount) await fail("Isi jumlah pembayaran.", back);
  if (!isDate(date)) await fail("Isi tanggal pembayaran.", back);
  if (!["tunai", "transfer", "qris"].includes(method)) await fail("Pilih cara bayar.", back);
  const p = await recordPaymentCore({ propertyId: prop.id, tenantId: t.id, amount, date, method: method as "tunai", note: s(fd, "note", 200), first: s(fd, "invoiceId") || undefined, recordedBy: user.id });
  await log(ctx, "payment", `${p.no} ${t.name} ${method} Rp ${amount.toLocaleString("id-ID")}`, { entity: "payment", entityId: p.id, amount });
  await done("Pembayaran dicatat.", `/app/pembayaran/${p.id}`);
}

export async function reversePayment(fd: FormData) {
  const ctx = await guard("payment");
  const { prop } = ctx;
  const [p] = await db.select().from(payments).where(eq(payments.id, s(fd, "id")));
  own(p, prop);
  if (p.method === "deposit" || p.method === "online") await fail("Pembayaran dari deposit atau online tidak bisa dibatalkan di sini.", `/app/pembayaran/${p.id}`);
  const reason = s(fd, "reason", 200);
  if (!reason) await fail("Tulis alasan pembatalan.", `/app/pembayaran/${p.id}`);
  await db.update(payments).set({ status: "reversed", reverseReason: reason }).where(eq(payments.id, p.id));
  await log(ctx, "reverse_payment", `${p.no} Rp ${p.amount.toLocaleString("id-ID")} dibatalkan: ${reason}`, { entity: "payment", entityId: p.id, amount: p.amount });
  await runEngine(prop);
  await done("Pembayaran dibatalkan. Tagihannya kembali belum lunas.", `/app/pembayaran/${p.id}`);
}

export async function createOtherInvoice(fd: FormData) {
  const ctx = await guard("billing");
  const { prop } = ctx;
  const [c] = await db.select().from(contracts).where(and(eq(contracts.tenantId, s(fd, "tenantId")), eq(contracts.status, "active")));
  own(c, prop);
  const amount = n(fd, "amount"), desc = s(fd, "desc", 120), due = s(fd, "due");
  if (!amount || !desc || !isDate(due)) await fail("Isi keterangan, jumlah, dan jatuh tempo.", "/app/tagihan/baru");
  const id = crypto.randomUUID();
  const no = (await numberer(prop.id, "INV"))();
  await db.insert(invoices).values({ id, propertyId: prop.id, contractId: c.id, tenantId: c.tenantId, roomId: c.roomId, no, type: "other", due, items: [{ kind: "charge", desc, amount }], payToken: token() });
  await log(ctx, "other_invoice", `${no}: ${desc} Rp ${amount.toLocaleString("id-ID")}`, { entity: "invoice", entityId: id, amount });
  await runEngine(prop);
  await done("Tagihan dibuat.", `/app/tagihan/${id}`);
}

export async function addInvoiceItem(fd: FormData) {
  const ctx = await guard("billing");
  const { prop } = ctx;
  const [i] = await db.select().from(invoices).where(eq(invoices.id, s(fd, "id")));
  own(i, prop);
  const a = n(fd, "amount"), desc = s(fd, "desc", 120), kind = s(fd, "kind") === "discount" ? "discount" : "charge";
  if (i.status === "void") await fail("Tagihan ini sudah dibatalkan.", `/app/tagihan/${i.id}`);
  if (!a || !desc) await fail("Isi keterangan dan jumlah.", `/app/tagihan/${i.id}`);
  const items = [...i.items, { kind, desc, amount: kind === "discount" ? -a : a } as Item];
  if (total({ items }) < 0) await fail("Potongan tidak boleh lebih besar dari total tagihan.", `/app/tagihan/${i.id}`);
  await db.update(invoices).set({ items }).where(eq(invoices.id, i.id));
  await log(ctx, kind === "discount" ? "discount" : "add_item", `${i.no}: ${desc} Rp ${a.toLocaleString("id-ID")}`, { entity: "invoice", entityId: i.id, amount: a });
  await runEngine(prop);
  await done("Rincian ditambahkan.", `/app/tagihan/${i.id}`);
}

export async function waiveLateFee(fd: FormData) {
  const ctx = await guard("billing");
  const { prop } = ctx;
  const [i] = await db.select().from(invoices).where(eq(invoices.id, s(fd, "id")));
  own(i, prop);
  const fee = i.items.find((x) => x.kind === "late_fee")?.amount || 0;
  await db.update(invoices).set({ items: i.items.filter((x) => x.kind !== "late_fee"), waived: true }).where(eq(invoices.id, i.id));
  await log(ctx, "waive_fee", `${i.no}: denda Rp ${fee.toLocaleString("id-ID")} dihapus`, { entity: "invoice", entityId: i.id, amount: fee });
  await done("Denda dihapus dan tidak akan dihitung lagi untuk tagihan ini.", `/app/tagihan/${i.id}`);
}

export async function voidInvoice(fd: FormData) {
  const ctx = await guard("billing");
  const { prop } = ctx;
  const [i] = await db.select().from(invoices).where(eq(invoices.id, s(fd, "id")));
  own(i, prop);
  const reason = s(fd, "reason", 200);
  if (!reason) await fail("Tulis alasan pembatalan.", `/app/tagihan/${i.id}`);
  const pays = await db.select().from(payments).where(eq(payments.propertyId, prop.id));
  if ((paidMap(pays as PaymentLike[]).get(i.id) || 0) > 0) await fail("Tagihan yang sudah ada pembayarannya tidak bisa dibatalkan. Batalkan pembayarannya dulu.", `/app/tagihan/${i.id}`);
  await db.update(invoices).set({ status: "void", voidReason: reason }).where(eq(invoices.id, i.id));
  await log(ctx, "void_invoice", `${i.no} Rp ${total(i).toLocaleString("id-ID")} dibatalkan: ${reason}`, { entity: "invoice", entityId: i.id, amount: total(i) });
  await done("Tagihan dibatalkan.", `/app/tagihan/${i.id}`);
}

export async function runEngineNow() {
  const ctx = await guard("any");
  const { prop } = ctx;
  const created = await runEngine(prop);
  await done(created ? `${created} tagihan baru dibuat.` : "Semua tagihan sudah terbaru.", "/app/tagihan");
}

export async function saveMeter(fd: FormData) {
  const ctx = await guard("checkin");
  const { prop } = ctx;
  const [r] = await db.select().from(rooms).where(eq(rooms.id, s(fd, "roomId")));
  own(r, prop);
  const back = `/app/kamar/${r.id}/meteran`;
  const [c] = await db.select().from(contracts).where(and(eq(contracts.roomId, r.id), eq(contracts.status, "active")));
  if (!c) await fail("Kamar ini kosong.", back);
  const a = parseFloat(s(fd, "start").replace(",", ".")), b = parseFloat(s(fd, "end").replace(",", ".")), rate = n(fd, "rate");
  const kind = s(fd, "kind") === "water" ? "water" : "electricity";
  if (!(a >= 0) || !(b >= a)) await fail("Angka akhir harus sama atau lebih besar dari angka awal.", back);
  if (!rate) await fail("Isi tarif per satuan.", back);
  const use = Math.round((b - a) * 10) / 10, amount = Math.round(use * rate);
  const label = kind === "water" ? "Air" : "Listrik", unit = kind === "water" ? "m³" : "kWh";
  await db.insert(meters).values({ propertyId: prop.id, roomId: r.id, contractId: c.id, kind, start: a, end: b, rate, amount, date: today() });
  if (amount > 0) {
    const item: Item = { kind, desc: `${label} ${use.toLocaleString("id-ID")} ${unit} x Rp ${rate.toLocaleString("id-ID")}`, amount };
    const all = await loadAll(prop.id);
    const target = all.invoices
      .filter((i) => i.contractId === c.id && i.type === "rent" && i.status !== "void" && !(all.paid.get(i.id) || 0))
      .sort((x, y) => (x.periodStart > y.periodStart ? -1 : 1))[0];
    if (target) await db.update(invoices).set({ items: [...target.items, item] }).where(eq(invoices.id, target.id));
    else {
      const no = (await numberer(prop.id, "INV"))();
      await db.insert(invoices).values({ id: crypto.randomUUID(), propertyId: prop.id, contractId: c.id, tenantId: c.tenantId, roomId: r.id, no, type: "other", due: addDays(today(), 7), items: [item], payToken: token() });
    }
    await runEngine(prop);
  }
  await done(`${label} kamar ${r.number} ditagihkan Rp ${amount.toLocaleString("id-ID")}.`, `/app/kamar/${r.id}`);
}

/* ---------- pengeluaran, perbaikan, pengumuman ---------- */
export async function addExpense(fd: FormData) {
  const ctx = await guard("expense");
  const { prop } = ctx;
  const amount = n(fd, "amount"), date = s(fd, "date"), category = s(fd, "category", 60);
  if (!amount || !isDate(date) || !category) await fail("Isi kategori, tanggal, dan jumlah.", "/app/keuangan/pengeluaran");
  await db.insert(expenses).values({ propertyId: prop.id, amount, date, category, description: s(fd, "description", 200) });
  await log(ctx, "add_expense", `${category} Rp ${amount.toLocaleString("id-ID")}${s(fd, "description") ? ": " + s(fd, "description", 200) : ""}`, { entity: "expense", amount });
  await done("Pengeluaran dicatat.", `/app/keuangan?bulan=${date.slice(0, 7)}`);
}

export async function deleteExpense(fd: FormData) {
  const ctx = await guard("expense");
  const { prop } = ctx;
  const [e] = await db.select().from(expenses).where(eq(expenses.id, s(fd, "id")));
  own(e, prop);
  await db.delete(expenses).where(eq(expenses.id, e.id));
  await log(ctx, "delete_expense", `${e.category} Rp ${e.amount.toLocaleString("id-ID")} tanggal ${e.date} dihapus`, { entity: "expense", amount: e.amount });
  if (e.ticketId) await db.update(tickets).set({ expenseId: null }).where(eq(tickets.id, e.ticketId));
  await done("Pengeluaran dihapus.", `/app/keuangan?bulan=${e.date.slice(0, 7)}`);
}

export async function createTicket(fd: FormData) {
  const ctx = await guard("tickets");
  const { prop } = ctx;
  const title = s(fd, "title", 120);
  if (!title) await fail("Tulis masalahnya.", "/app/perbaikan/baru");
  const roomId = s(fd, "roomId");
  if (roomId) { const [r] = await db.select().from(rooms).where(eq(rooms.id, roomId)); own(r, prop); }
  const urg = s(fd, "urgency");
  await db.insert(tickets).values({
    propertyId: prop.id, roomId: roomId || null, title, description: s(fd, "description", 1000),
    urgency: urg === "high" || urg === "low" ? urg : "normal", createdAt: today(), log: [{ d: today(), s: "new" }],
  });
  await done("Laporan kerusakan disimpan.", "/app/perbaikan");
}

export async function updateTicket(fd: FormData) {
  const ctx = await guard("tickets");
  const { prop } = ctx;
  const [t] = await db.select().from(tickets).where(eq(tickets.id, s(fd, "id")));
  own(t, prop);
  if (fd.get("delete")) {
    await db.delete(tickets).where(eq(tickets.id, t.id));
    await done("Laporan dihapus.", "/app/perbaikan");
  }
  const status = s(fd, "status") as typeof t.status;
  if (!["new", "work", "wait", "done", "rejected"].includes(status)) await fail("Pilih status.", `/app/perbaikan/${t.id}`);
  const note = s(fd, "note", 200), cost = n(fd, "cost");
  const log = status !== t.status || note ? [...t.log, { d: today(), s: status, n: note }] : t.log;
  let expenseId = t.expenseId;
  if (status === "done" && fd.get("toExpense") === "on" && cost > 0 && !expenseId) {
    const [e] = await db.insert(expenses).values({ propertyId: prop.id, date: today(), category: "Perbaikan", amount: cost, description: t.title, ticketId: t.id }).returning();
    expenseId = e.id;
  }
  await db.update(tickets).set({ status, cost, log, expenseId, doneAt: status === "done" ? t.doneAt || today() : null }).where(eq(tickets.id, t.id));
  await done("Laporan diperbarui.", `/app/perbaikan/${t.id}`);
}

export async function createNotice(fd: FormData) {
  const ctx = await guard("notices");
  const { prop } = ctx;
  const title = s(fd, "title", 120), body = s(fd, "body", 3000);
  if (!title || !body) await fail("Isi judul dan isi pengumuman.", "/app/pengumuman");
  const [row] = await db.insert(notices).values({ propertyId: prop.id, title, body, date: today() }).returning();
  await done("Pengumuman disimpan. Kirim ke penghuni lewat tombol di bawah.", `/app/pengumuman/${row.id}`);
}

export async function deleteNotice(fd: FormData) {
  const ctx = await guard("notices");
  const { prop } = ctx;
  const [row] = await db.select().from(notices).where(eq(notices.id, s(fd, "id")));
  own(row, prop);
  await db.delete(notices).where(eq(notices.id, row.id));
  await done("Pengumuman dihapus.", "/app/pengumuman");
}

/* ---------- pengaturan pemilik ---------- */
export async function saveTemplates(fd: FormData) {
  const ctx = await guard("owner");
  const { user } = ctx;
  if (fd.get("reset")) {
    await db.update(ownerSettings).set({ templates: null }).where(eq(ownerSettings.userId, user.id));
    await done("Template dikembalikan ke teks bawaan.", "/app/pengaturan#template");
  }
  const t = { tagihan: s(fd, "tagihan", 2000), telat: s(fd, "telat", 2000), lunas: s(fd, "lunas", 2000), pengingat: s(fd, "pengingat", 2000) };
  await db.update(ownerSettings).set({
    templates: Object.fromEntries(Object.entries(t).filter(([k, v]) => v && v !== DEFAULT_TEMPLATES[k as keyof typeof t])),
  }).where(eq(ownerSettings.userId, user.id));
  await done("Template pesan disimpan.", "/app/pengaturan#template");
}

export async function saveMidtrans(fd: FormData) {
  const ctx = await guard("owner");
  const { user } = ctx;
  if (fd.get("remove")) {
    await db.update(ownerSettings).set({ midtransServerKeyEnc: null, midtransClientKey: null }).where(eq(ownerSettings.userId, user.id));
    await done("Kunci Midtrans dihapus. Link bayar online tidak aktif.", "/app/pengaturan#midtrans");
  }
  const serverKey = s(fd, "serverKey", 200);
  const production = fd.get("production") === "on";
  if (serverKey && !/^(SB-)?Mid-server-[\w-]+$/.test(serverKey)) await fail("Server key Midtrans tidak dikenali. Contoh: SB-Mid-server-xxxx atau Mid-server-xxxx.", "/app/pengaturan#midtrans");
  if (serverKey && production === serverKey.startsWith("SB-")) await fail(production ? "Mode produksi butuh server key produksi (tanpa awalan SB-)." : "Mode sandbox butuh server key sandbox (berawalan SB-).", "/app/pengaturan#midtrans");
  await db.update(ownerSettings).set({
    ...(serverKey ? { midtransServerKeyEnc: encrypt(serverKey) } : {}),
    midtransClientKey: s(fd, "clientKey", 200) || null,
    midtransProduction: production,
    midtransFeeToTenant: fd.get("feeToTenant") === "on",
  }).where(eq(ownerSettings.userId, user.id));
  await done("Pengaturan Midtrans disimpan.", "/app/pengaturan#midtrans");
}

export async function deleteDemo() {
  const user = await requireUser();
  const demos = await db.select({ id: properties.id }).from(properties).where(and(eq(properties.ownerId, user.id), eq(properties.demo, true)));
  if (demos.length) {
    await db.delete(gatewayOrders).where(inArray(gatewayOrders.propertyId, demos.map((d) => d.id)));
    await db.delete(properties).where(inArray(properties.id, demos.map((d) => d.id)));
  }
  await db.update(ownerSettings).set({ activePropertyId: null }).where(eq(ownerSettings.userId, user.id));
  await done("Kos contoh dihapus.", "/app");
}

/* ---------- penjaga ---------- */
const PERM_KEYS: (keyof StaffPerms)[] = ["checkin", "payment", "billing", "expense", "finance", "rooms", "tickets", "notices"];
const permsFrom = (fd: FormData) => Object.fromEntries(PERM_KEYS.map((k) => [k, fd.get(`perm_${k}`) === "on"])) as StaffPerms;

export async function inviteStaff(fd: FormData) {
  const ctx = await guard("owner");
  const back = "/app/penjaga";
  if (!ctx.plan.def.features.staff) await fail("Akun penjaga tersedia di paket Juragan ke atas.", "/app/langganan");
  const email = s(fd, "email", 120).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) await fail("Isi email Google penjaga dengan benar.", back);
  if (email === (ctx.user.email || "").toLowerCase()) await fail("Itu email akunmu sendiri.", back);
  const all = await db.select({ id: members.id, propertyId: members.propertyId }).from(members).where(and(inArray(members.propertyId, ctx.access.filter((a) => a.role === "owner").map((a) => a.prop.id)), eq(members.active, true)));
  if (all.length >= ctx.plan.def.maxStaff) await fail(`Paket ${ctx.plan.def.name} maksimal ${ctx.plan.def.maxStaff} penjaga.`, "/app/langganan");
  await db.insert(members).values({ propertyId: ctx.prop.id, email, name: s(fd, "name", 60), perms: fd.get("defaults") ? DEFAULT_STAFF_PERMS : permsFrom(fd) })
    .onConflictDoUpdate({ target: [members.propertyId, members.email], set: { active: true, name: s(fd, "name", 60) } });
  await log(ctx, "staff_add", `Penjaga ${email} ditambahkan`);
  await done("Penjaga ditambahkan. Minta dia masuk dengan akun Google tersebut.", back);
}

export async function updateStaff(fd: FormData) {
  const ctx = await guard("owner");
  const [m] = await db.select().from(members).where(eq(members.id, s(fd, "id")));
  own(m, ctx.prop);
  if (fd.get("remove")) {
    await db.update(members).set({ active: false }).where(eq(members.id, m.id));
    await log(ctx, "staff_remove", `Akses penjaga ${m.email} dicabut`);
    await done("Akses penjaga dicabut.", "/app/penjaga");
  }
  await db.update(members).set({ perms: permsFrom(fd), name: s(fd, "name", 60) || m.name }).where(eq(members.id, m.id));
  await log(ctx, "staff_perms", `Izin penjaga ${m.email} diubah`);
  await done("Izin penjaga disimpan.", "/app/penjaga");
}

/** Pemilik menerima setoran tunai dari penjaga. */
export async function receiveHandover(fd: FormData) {
  const ctx = await guard("owner");
  const staff = s(fd, "staff");
  const held = (await db.select().from(payments).where(and(eq(payments.propertyId, ctx.prop.id), eq(payments.method, "tunai"), eq(payments.status, "ok"), eq(payments.recordedBy, staff))))
    .filter((p) => !p.handoverId);
  if (!held.length) await fail("Tidak ada uang tunai yang perlu disetor.", "/app/setoran");
  const amount = held.reduce((x, p) => x + p.amount, 0);
  const received = n(fd, "received");
  const [h] = await db.insert(handovers).values({ propertyId: ctx.prop.id, staffUserId: staff, amount, paymentIds: held.map((p) => p.id), receivedBy: ctx.user.id, note: s(fd, "note", 200) }).returning();
  await db.update(payments).set({ handoverId: h.id }).where(inArray(payments.id, held.map((p) => p.id)));
  await log(ctx, "handover", `Setoran tunai Rp ${amount.toLocaleString("id-ID")} diterima${received && received !== amount ? `, uang yang diterima Rp ${received.toLocaleString("id-ID")}` : ""}`, { amount });
  if (received && received < amount) {
    await db.insert(alerts).values({ propertyId: ctx.prop.id, key: `short-${h.id}`, kind: "handover_short", severity: "high", amount: amount - received,
      title: `Setoran kurang Rp ${(amount - received).toLocaleString("id-ID")}`, detail: `Tercatat Rp ${amount.toLocaleString("id-ID")}, diterima Rp ${received.toLocaleString("id-ID")}.`, href: "/app/setoran" });
  }
  await done(received && received < amount ? "Setoran dicatat. Selisihnya masuk daftar pemeriksaan." : "Setoran diterima dan dicatat.", "/app/setoran");
}

export async function reviewAlert(fd: FormData) {
  const ctx = await guard("owner");
  const now = new Date().toISOString();
  if (fd.get("all")) await db.update(alerts).set({ reviewedAt: now, reviewedBy: ctx.user.id }).where(and(eq(alerts.propertyId, ctx.prop.id)));
  else {
    const [a] = await db.select().from(alerts).where(eq(alerts.id, s(fd, "id")));
    own(a, ctx.prop);
    await db.update(alerts).set({ reviewedAt: fd.get("undo") ? null : now, reviewedBy: fd.get("undo") ? null : ctx.user.id }).where(eq(alerts.id, a.id));
  }
  await done("Ditandai sudah dicek.", "/app/periksa");
}

export async function runDetectorNow() {
  const ctx = await guard("owner");
  if (!ctx.plan.def.features.detector) await fail("Pemeriksaan otomatis tersedia di paket Juragan ke atas.", "/app/langganan");
  const n2 = await runDetector(ctx.prop);
  await done(n2 ? "Pemeriksaan selesai." : "Pemeriksaan selesai, tidak ada yang janggal.", "/app/periksa");
}

export async function toggleDigest(fd: FormData) {
  const ctx = await guard("owner");
  await db.update(ownerSettings).set({ digestEmail: fd.get("on") === "1" }).where(eq(ownerSettings.userId, ctx.user.id));
  await done("Pengaturan email disimpan.", "/app/periksa");
}

/* ---------- portal penghuni ---------- */
export async function resetPortal(fd: FormData) {
  const ctx = await guard("checkin");
  const [t] = await db.select().from(tenants).where(eq(tenants.id, s(fd, "id")));
  own(t, ctx.prop);
  await db.update(tenants).set({ portalToken: token() }).where(eq(tenants.id, t.id));
  await log(ctx, "portal_reset", `Link portal ${t.name} diganti`, { entity: "tenant", entityId: t.id });
  await done("Link portal lama tidak berlaku lagi. Kirim link yang baru.", `/app/penghuni/${t.id}`);
}

export async function applyNoticeRequest(fd: FormData) {
  const ctx = await guard("checkin");
  const [c] = await db.select().from(contracts).where(eq(contracts.id, s(fd, "id")));
  own(c, ctx.prop);
  if (!c.noticeRequest) await fail("Tidak ada pengajuan keluar.", `/app/penghuni/${c.tenantId}`);
  if (fd.get("reject")) {
    await db.update(contracts).set({ noticeRequest: null }).where(eq(contracts.id, c.id));
    await done("Pengajuan keluar ditolak.", `/app/penghuni/${c.tenantId}`);
  }
  await db.update(contracts).set({ endDate: c.noticeRequest!.date, noticeDate: c.noticeRequest!.at.slice(0, 10) }).where(eq(contracts.id, c.id));
  await log(ctx, "move_out_plan", `Pengajuan keluar ${c.noticeRequest!.date} disetujui`, { entity: "tenant", entityId: c.tenantId });
  await done("Rencana keluar disetujui.", `/app/penghuni/${c.tenantId}`);
}

/* ---------- halaman publik & booking ---------- */
export async function savePublicPage(fd: FormData) {
  const ctx = await guard("owner");
  const back = "/app/booking/halaman";
  const isPublic = fd.get("isPublic") === "on";
  if (isPublic && !ctx.plan.def.features.booking) await fail("Halaman publik dan booking tersedia di paket Juragan ke atas.", "/app/langganan");
  const slug = s(fd, "slug", 60).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  if (isPublic && slug.length < 3) await fail("Alamat halaman minimal 3 huruf (huruf kecil, angka, dan tanda hubung).", back);
  if (slug) {
    const [other] = await db.select({ id: properties.id }).from(properties).where(eq(properties.slug, slug));
    if (other && other.id !== ctx.prop.id) await fail("Alamat itu sudah dipakai kos lain. Coba yang lain.", back);
  }
  await db.update(properties).set({ isPublic, slug: slug || null, description: s(fd, "description", 3000), dpAmount: n(fd, "dpAmount") }).where(eq(properties.id, ctx.prop.id));
  await done(isPublic ? "Halaman publik aktif." : "Pengaturan halaman publik disimpan.", back);
}

export async function bookingAction(fd: FormData) {
  const ctx = await guard("checkin");
  const [b] = await db.select().from(bookings).where(eq(bookings.id, s(fd, "id")));
  own(b, ctx.prop);
  const act = s(fd, "act");
  if (act === "convert") redirect(`/app/checkin?booking=${b.id}`);
  const status = act === "approve" ? "approved" : act === "reject" ? "rejected" : null;
  if (!status) await fail("Tindakan tidak dikenal.", "/app/booking");
  await db.update(bookings).set({ status: status! }).where(eq(bookings.id, b.id));
  await log(ctx, `booking_${act}`, `Booking ${b.name} ${status === "approved" ? "disetujui" : "ditolak"}`);
  await done(status === "approved" ? "Booking disetujui. Hubungi calon penghuni lewat WhatsApp." : b.dpPaid ? "Booking ditolak. Kembalikan DP lewat dashboard Midtrans atau transfer." : "Booking ditolak.", "/app/booking");
}

/* ---------- langganan ---------- */
export async function startPlanPayment(fd: FormData) {
  const ctx = await guard("owner");
  const tier = s(fd, "tier") as Tier;
  const months = s(fd, "months") === "12" ? 12 : 1;
  if (!(tier in PLANS) || tier === "gratis") await fail("Pilih paket.", "/app/langganan");
  const key = process.env.PLATFORM_MIDTRANS_SERVER_KEY;
  if (!key) await fail("Pembayaran langganan belum dikonfigurasi pengelola aplikasi.", "/app/langganan");
  const amount = months === 12 ? yearlyPrice(tier) : PLANS[tier].monthly;
  const orderId = `JK-PLAN-${Date.now().toString(36)}-${token(4)}`.slice(0, 50);
  const base = await baseUrl();
  let url = "";
  try {
    const snap = await createSnap(key!, ["1", "true"].includes(process.env.PLATFORM_MIDTRANS_PRODUCTION || ""), {
      orderId, amount, customer: { name: ctx.user.name || "Pemilik kos", email: ctx.user.email || undefined },
      items: [{ id: `${tier}-${months}`, name: `${PLANS[tier].name} ${months} bulan`, price: amount, quantity: 1 }],
      finishUrl: `${base}/app/langganan`,
    });
    url = snap.redirectUrl;
  } catch (e) {
    console.error("plan snap", e);
    await fail("Halaman pembayaran belum bisa dibuka. Coba lagi beberapa saat lagi.", "/app/langganan");
  }
  await db.insert(gatewayOrders).values({ orderId, kind: "plan", userId: ctx.user.id, planTier: tier, planMonths: months, amount, redirectUrl: url });
  redirect(url);
}


/* ---------- WhatsApp otomatis (GOWA) ---------- */
const WA_BACK = "/app/pengaturan#whatsapp";

export async function saveWa(fd: FormData) {
  const ctx = await guard("owner", WA_BACK);
  if (fd.get("remove")) {
    await db.update(ownerSettings).set({ waAuto: false, gowaUrl: null, gowaUser: null, gowaPassEnc: null, gowaDevice: null }).where(eq(ownerSettings.userId, ctx.user.id));
    await log(ctx, "wa_disconnect", "memutus WhatsApp otomatis");
    await done("WhatsApp otomatis diputus.", WA_BACK);
  }
  if (!ctx.plan.def.features.waAuto) await fail("WhatsApp otomatis tersedia di paket Juragan ke atas.", "/app/langganan");
  const url = checkGowaUrl(s(fd, "url", 300));
  if (!url.ok) await fail(url.error, WA_BACK);
  const pass = s(fd, "pass", 200);
  const allowed = new Set(STAGE_OPTIONS.map((o) => o.v));
  const stages = fd.getAll("stage").map((v) => Number(v)).filter((v) => allowed.has(v));
  const auto = fd.get("auto") === "1";
  if (auto && !stages.length) await fail("Pilih minimal satu jadwal pengingat.", WA_BACK);
  await db.update(ownerSettings).set({
    gowaUrl: (url as { url: string }).url, gowaUser: s(fd, "user", 100) || null, gowaDevice: s(fd, "device", 100) || null,
    ...(pass ? { gowaPassEnc: encrypt(pass) } : {}),
    waStages: stages.sort((a, b) => a - b), waAuto: auto,
  }).where(eq(ownerSettings.userId, ctx.user.id));
  await log(ctx, "wa_settings", auto ? `mengaktifkan WhatsApp otomatis (${stages.join(", ")})` : "menyimpan pengaturan WhatsApp, otomatis nonaktif");
  await done(auto ? "Pengaturan disimpan. Pengingat dikirim otomatis setiap pagi sekitar jam 08.00." : "Pengaturan disimpan. Pengingat otomatis belum aktif.", WA_BACK);
}

export async function testWa(fd: FormData) {
  const ctx = await guard("owner", WA_BACK);
  const conf = gowaConf(await getSettings(ctx.user.id));
  if (!conf) await fail("Simpan alamat server WhatsApp dulu.", WA_BACK);
  const st = await gowaStatus(conf!);
  if (!st.ok) await fail(st.error, WA_BACK);
  if (st.ok && !st.loggedIn) await fail("Server tersambung, tapi WhatsApp belum login. Buka halaman server GOWA dan scan QR dengan WhatsApp di HP.", WA_BACK);
  const to = s(fd, "phone", 30) || ctx.prop.phone;
  if (!to) await fail("Isi nomor tujuan tes.", WA_BACK);
  const r = await gowaSend(conf!, to, `Tes dari Juragan Kos untuk ${ctx.prop.name}: WhatsApp otomatis sudah tersambung.`);
  if (!r.ok) await fail(`Gagal mengirim: ${r.error}`, WA_BACK);
  await done(`Pesan tes terkirim ke ${to}.`, WA_BACK);
}

export async function runWaNow() {
  const ctx = await guard("owner", WA_BACK);
  const st = await getSettings(ctx.user.id);
  if (!ctx.plan.def.features.waAuto) await fail("WhatsApp otomatis tersedia di paket Juragan ke atas.", "/app/langganan");
  if (!st.waAuto || !gowaConf(st)) await fail("Aktifkan WhatsApp otomatis dulu.", WA_BACK);
  const base = await baseUrl();
  const budget = { left: 60 };
  const tot = { sent: 0, failed: 0, skipped: 0 };
  let err = "";
  for (const p of await db.select().from(properties).where(eq(properties.ownerId, ctx.user.id))) {
    await runEngine(p);
    const r = await runReminders(p, st, base, budget);
    tot.sent += r.sent; tot.failed += r.failed; tot.skipped += r.skipped; err ||= r.error || "";
  }
  await log(ctx, "wa_run", `menjalankan pengingat WhatsApp: ${tot.sent} terkirim, ${tot.failed} gagal`);
  if (err) await fail(`${tot.sent} terkirim, ${tot.failed} gagal: ${err}`, WA_BACK);
  await done(tot.sent + tot.failed + tot.skipped ? `Pengingat hari ini: ${tot.sent} terkirim, ${tot.failed} gagal, ${tot.skipped} dilewati.` : "Tidak ada tagihan yang jadwal pengingatnya hari ini.", WA_BACK);
}
