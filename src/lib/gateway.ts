import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { bookings, gatewayOrders, invoices, ownerSettings, properties, payments } from "@/db/schema";
import { decrypt } from "@/lib/crypto";
import { getStatus, isPaid, verifySignature, type MidtransNotification } from "@/lib/midtrans";
import { recordPaymentCore } from "@/lib/payments";
import { runEngine, today } from "@/lib/server";
import type { Tier } from "@/lib/plans";

export async function ownerKeysForProperty(propertyId: string) {
  const [p] = await db.select().from(properties).where(eq(properties.id, propertyId));
  if (!p) return null;
  const [s] = await db.select().from(ownerSettings).where(eq(ownerSettings.userId, p.ownerId));
  if (!s?.midtransServerKeyEnc) return { prop: p, serverKey: null, production: false };
  return { prop: p, serverKey: decrypt(s.midtransServerKeyEnc), production: s.midtransProduction };
}
const platformKeys = () => ({ serverKey: process.env.PLATFORM_MIDTRANS_SERVER_KEY || null, production: ["1", "true"].includes(process.env.PLATFORM_MIDTRANS_PRODUCTION || "") });

async function keysForOrder(o: typeof gatewayOrders.$inferSelect) {
  if (o.kind === "plan") return platformKeys();
  if (!o.propertyId) return null;
  return ownerKeysForProperty(o.propertyId);
}

/** Tambah masa langganan: mulai dari akhir masa aktif sekarang bila masih aktif, atau dari hari ini. */
export { extendUntil } from "./plans";
import { extendUntil } from "./plans";

/**
 * Terapkan status transaksi Midtrans. Dipakai oleh webhook dan saat pembeli kembali dari halaman bayar.
 * `trusted` = data diambil langsung dari API Midtrans (tidak perlu cek tanda tangan).
 */
export async function applyMidtrans(n: MidtransNotification, opts: { trusted: boolean }) {
  const [order] = await db.select().from(gatewayOrders).where(eq(gatewayOrders.orderId, n.order_id));
  if (!order) return { ok: false as const, reason: "order tidak dikenal" };
  const keys = await keysForOrder(order);
  if (!keys?.serverKey) return { ok: false as const, reason: "kunci Midtrans tidak ada" };
  if (!opts.trusted && !verifySignature(n, keys.serverKey)) return { ok: false as const, reason: "tanda tangan tidak cocok" };
  const gross = Math.round(Number(n.gross_amount));
  if (gross !== order.amount) return { ok: false as const, reason: "nominal tidak cocok" };
  const now = new Date().toISOString();
  if (!isPaid(n)) {
    const st = ["expire", "cancel", "deny", "failure"].includes(n.transaction_status) ? n.transaction_status : "pending";
    if (order.status !== "paid") await db.update(gatewayOrders).set({ status: st, updatedAt: now }).where(eq(gatewayOrders.orderId, order.orderId));
    return { ok: true as const, status: st };
  }
  if (order.status === "paid") return { ok: true as const, status: "paid" };
  // tandai lunas lebih dulu supaya notifikasi ganda tidak memproses dua kali
  const res = await db.update(gatewayOrders).set({ status: "paid", updatedAt: now }).where(eq(gatewayOrders.orderId, order.orderId)).returning();
  if (!res.length) return { ok: true as const, status: "paid" };
  const ref = n.transaction_id || n.order_id;

  if (order.kind === "invoice" && order.invoiceId) {
    const [inv] = await db.select().from(invoices).where(eq(invoices.id, order.invoiceId));
    if (inv) {
      const [dupe] = await db.select({ id: payments.id }).from(payments).where(eq(payments.gatewayRef, ref));
      if (!dupe) {
        await recordPaymentCore({ propertyId: inv.propertyId, tenantId: inv.tenantId, amount: gross, date: today(), method: "online", note: `Midtrans ${n.payment_type || ""} ${n.order_id}`.trim(), first: inv.id, gatewayRef: ref });
        const [prop] = await db.select().from(properties).where(eq(properties.id, inv.propertyId));
        if (prop) await runEngine(prop);
      }
    }
  } else if (order.kind === "booking" && order.bookingId) {
    await db.update(bookings).set({ dpPaid: gross, dpRef: ref }).where(eq(bookings.id, order.bookingId));
  } else if (order.kind === "plan" && order.userId && order.planTier) {
    const [s] = await db.select().from(ownerSettings).where(eq(ownerSettings.userId, order.userId));
    const t = today();
    const current = s?.plan === order.planTier ? s.planUntil : null;
    await db.update(ownerSettings).set({ plan: order.planTier as Tier, planUntil: extendUntil(current, t, order.planMonths || 1) }).where(eq(ownerSettings.userId, order.userId));
  }
  return { ok: true as const, status: "paid" };
}

/** Tanyakan status ke Midtrans lalu terapkan. Untuk saat pembeli kembali dari halaman bayar. */
export async function syncOrder(orderId: string) {
  const [order] = await db.select().from(gatewayOrders).where(eq(gatewayOrders.orderId, orderId));
  if (!order || order.status === "paid") return order?.status || null;
  const keys = await keysForOrder(order);
  if (!keys?.serverKey) return order.status;
  try {
    const n = await getStatus(keys.serverKey, keys.production, orderId);
    if (n?.order_id === orderId && n.transaction_status) {
      const r = await applyMidtrans(n, { trusted: true });
      return r.ok ? r.status : order.status;
    }
  } catch { /* jaringan gagal: biarkan webhook yang menyelesaikan */ }
  return order.status;
}
