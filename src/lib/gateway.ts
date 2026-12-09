import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { gatewayOrders, invoices, ownerSettings, properties, payments } from "@/db/schema";
import { decrypt } from "@/lib/crypto";
import { getStatus, isPaid, verifySignature, type MidtransNotification } from "@/lib/midtrans";
import { recordPaymentCore } from "@/lib/payments";
import { runEngine, today } from "@/lib/server";

export async function ownerKeysForProperty(propertyId: string) {
  const [p] = await db.select().from(properties).where(eq(properties.id, propertyId));
  if (!p) return null;
  const [s] = await db.select().from(ownerSettings).where(eq(ownerSettings.userId, p.ownerId));
  if (!s?.midtransServerKeyEnc) return { prop: p, serverKey: null, production: false };
  return { prop: p, serverKey: decrypt(s.midtransServerKeyEnc), production: s.midtransProduction };
}

/**
 * Terapkan status transaksi Midtrans ke tagihan. Dipakai oleh webhook dan saat penghuni kembali dari halaman bayar.
 * `trusted` = data sudah diambil langsung dari API Midtrans (tidak perlu cek tanda tangan).
 */
export async function applyMidtrans(n: MidtransNotification, opts: { trusted: boolean }) {
  const [order] = await db.select().from(gatewayOrders).where(eq(gatewayOrders.orderId, n.order_id));
  if (!order) return { ok: false as const, reason: "order tidak dikenal" };
  const keys = await ownerKeysForProperty(order.propertyId);
  if (!keys?.serverKey) return { ok: false as const, reason: "kunci Midtrans tidak ada" };
  if (!opts.trusted && !verifySignature(n, keys.serverKey)) return { ok: false as const, reason: "tanda tangan tidak cocok" };
  const gross = Math.round(Number(n.gross_amount));
  if (gross !== order.amount) return { ok: false as const, reason: "nominal tidak cocok" };
  const now = new Date().toISOString();
  if (isPaid(n)) {
    if (order.status !== "paid") {
      const [inv] = await db.select().from(invoices).where(eq(invoices.id, order.invoiceId));
      if (inv) {
        const ref = n.transaction_id || n.order_id;
        const [dupe] = await db.select({ id: payments.id }).from(payments).where(eq(payments.gatewayRef, ref));
        if (!dupe) {
          await recordPaymentCore({
            propertyId: inv.propertyId, tenantId: inv.tenantId, amount: gross, date: today(), method: "online",
            note: `Midtrans ${n.payment_type || ""} ${n.order_id}`.trim(), first: inv.id, gatewayRef: ref,
          });
          await runEngine(keys.prop);
        }
      }
      await db.update(gatewayOrders).set({ status: "paid", updatedAt: now }).where(eq(gatewayOrders.orderId, order.orderId));
    }
    return { ok: true as const, status: "paid" };
  }
  const st = ["expire", "cancel", "deny", "failure"].includes(n.transaction_status) ? n.transaction_status : "pending";
  if (order.status !== "paid") await db.update(gatewayOrders).set({ status: st, updatedAt: now }).where(eq(gatewayOrders.orderId, order.orderId));
  return { ok: true as const, status: st };
}

/** Tanyakan status ke Midtrans lalu terapkan. Untuk saat penghuni kembali dari halaman bayar. */
export async function syncOrder(orderId: string) {
  const [order] = await db.select().from(gatewayOrders).where(eq(gatewayOrders.orderId, orderId));
  if (!order || order.status === "paid") return order?.status || null;
  const keys = await ownerKeysForProperty(order.propertyId);
  if (!keys?.serverKey) return order.status;
  try {
    const n = await getStatus(keys.serverKey, keys.production, orderId);
    if (n?.order_id === orderId && n.transaction_status) return (await applyMidtrans(n, { trusted: true })).ok ? (isPaid(n) ? "paid" : n.transaction_status) : order.status;
  } catch { /* jaringan gagal: biarkan webhook yang menyelesaikan */ }
  return order.status;
}
