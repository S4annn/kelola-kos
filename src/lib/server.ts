import "server-only";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { and, eq, like, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import {
  properties, ownerSettings, roomTypes, rooms, tenants, contracts, invoices, payments, expenses, tickets, notices, meters,
  type Property, type Invoice, type Payment,
} from "@/db/schema";
import { planEngine, todayIn, paidMap, type InvoiceLike, type PaymentLike, type ContractLike } from "@/lib/billing";
import { token } from "@/lib/crypto";

export const today = () => todayIn("Asia/Jakarta");

export async function requireUser() {
  const s = await auth();
  if (!s?.user?.id) redirect("/masuk");
  return s.user as { id: string; name?: string | null; email?: string | null; image?: string | null };
}

export async function getSettings(userId: string) {
  const [s] = await db.select().from(ownerSettings).where(eq(ownerSettings.userId, userId));
  if (s) return s;
  await db.insert(ownerSettings).values({ userId }).onConflictDoNothing();
  const [n] = await db.select().from(ownerSettings).where(eq(ownerSettings.userId, userId));
  return n;
}

/** Pengguna + kos aktif. Mengarahkan ke /app/mulai bila belum punya kos. */
export async function requireProp() {
  const user = await requireUser();
  const settings = await getSettings(user.id);
  const props = await db.select().from(properties).where(eq(properties.ownerId, user.id)).orderBy(properties.createdAt);
  if (!props.length) redirect("/app/mulai");
  const prop = props.find((p) => p.id === settings.activePropertyId) || props[0];
  return { user, settings, props, prop };
}

/** Pastikan entitas milik kos aktif; bila tidak, 404 tanpa membocorkan apa pun. */
export function own<T extends { propertyId: string } | undefined>(row: T, prop: Property): NonNullable<T> {
  if (!row || row.propertyId !== prop.id) redirect("/app?e=notfound");
  return row as NonNullable<T>;
}

export async function loadAll(propertyId: string) {
  const w = <T extends { propertyId: unknown }>(t: T) => eq((t as unknown as typeof rooms).propertyId, propertyId);
  const [types, roomRows, tenantRows, contractRows, invoiceRows, paymentRows, expenseRows, ticketRows, noticeRows, meterRows] = await Promise.all([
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
  ]);
  const paid = paidMap(paymentRows as PaymentLike[]);
  return {
    types, rooms: roomRows, tenants: tenantRows, contracts: contractRows, invoices: invoiceRows, payments: paymentRows,
    expenses: expenseRows, tickets: ticketRows, notices: noticeRows, meters: meterRows, paid,
  };
}
export type All = Awaited<ReturnType<typeof loadAll>>;

/** Nomor berurutan per kos per bulan, misalnya INV-202612-007. */
export async function numberer(propertyId: string, prefix: "INV" | "KW") {
  const t = today();
  const pre = `${prefix}-${t.slice(0, 4)}${t.slice(5, 7)}-`;
  const table = prefix === "INV" ? invoices : payments;
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)` })
    .from(table)
    .where(and(eq(table.propertyId, propertyId), like(table.no, `${pre}%`)));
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
