"use server";
import { redirect } from "next/navigation";
import { and, eq, desc } from "drizzle-orm";
import { db } from "@/db";
import { gatewayOrders, invoices, payments, rooms, tenants } from "@/db/schema";
import { paidMap, remainOf, type PaymentLike } from "@/lib/billing";
import { ownerKeysForProperty } from "@/lib/gateway";
import { createSnap } from "@/lib/midtrans";
import { baseUrl } from "@/lib/messages";
import { token as rnd } from "@/lib/crypto";

/** Dipanggil penghuni (tanpa login) dari halaman bayar. Membuat transaksi Midtrans lalu mengalihkan ke halaman bayarnya. */
export async function startPayment(fd: FormData) {
  const t = String(fd.get("token") || "");
  const [inv] = await db.select().from(invoices).where(eq(invoices.payToken, t));
  if (!inv || inv.status === "void") redirect(`/bayar/${encodeURIComponent(t)}`);
  const pays = await db.select().from(payments).where(and(eq(payments.propertyId, inv.propertyId), eq(payments.tenantId, inv.tenantId)));
  const amount = remainOf(inv, paidMap(pays as PaymentLike[]));
  if (amount <= 0) redirect(`/bayar/${t}`);
  const keys = await ownerKeysForProperty(inv.propertyId);
  if (!keys?.serverKey) redirect(`/bayar/${t}?gagal=nonaktif`);

  const [pending] = await db.select().from(gatewayOrders)
    .where(and(eq(gatewayOrders.invoiceId, inv.id), eq(gatewayOrders.status, "pending"), eq(gatewayOrders.amount, amount)))
    .orderBy(desc(gatewayOrders.createdAt)).limit(1);
  if (pending?.redirectUrl && Date.now() - Date.parse(pending.createdAt) < 20 * 3600 * 1000) redirect(pending.redirectUrl);

  const [tn] = await db.select().from(tenants).where(eq(tenants.id, inv.tenantId));
  const [rm] = await db.select().from(rooms).where(eq(rooms.id, inv.roomId));
  const orderId = `KK-${Date.now().toString(36)}-${rnd(4)}`.slice(0, 50);
  const base = await baseUrl();
  let url: string;
  try {
    const snap = await createSnap(keys.serverKey, keys.production, {
      orderId, amount,
      customer: { name: tn?.name || "Penghuni", phone: tn?.phone, email: tn?.email },
      items: [{ id: inv.no, name: `${inv.no} kamar ${rm?.number || ""}`.trim(), price: amount, quantity: 1 }],
      finishUrl: `${base}/bayar/${t}`,
    });
    url = snap.redirectUrl;
  } catch (e) {
    console.error("midtrans", e);
    redirect(`/bayar/${t}?gagal=midtrans`);
  }
  await db.insert(gatewayOrders).values({ orderId, invoiceId: inv.id, propertyId: inv.propertyId, amount, redirectUrl: url });
  redirect(url);
}
