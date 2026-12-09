import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { invoices, payments } from "@/db/schema";
import { allocate, paidMap, type InvoiceLike, type PaymentLike } from "@/lib/billing";
import { numberer } from "@/lib/server";
import { token } from "@/lib/crypto";

/** Catat pembayaran dan bagikan ke tagihan terbuka penghuni (tagihan `first` didahulukan). */
export async function recordPaymentCore(a: {
  propertyId: string; tenantId: string; amount: number; date: string;
  method: "tunai" | "transfer" | "qris" | "online" | "deposit"; note?: string; first?: string; gatewayRef?: string; gatewayFee?: number; recordedBy?: string;
}) {
  const [tInv, allPays] = await Promise.all([
    db.select().from(invoices).where(and(eq(invoices.propertyId, a.propertyId), eq(invoices.tenantId, a.tenantId))),
    db.select().from(payments).where(and(eq(payments.propertyId, a.propertyId), eq(payments.tenantId, a.tenantId))),
  ]);
  const paid = paidMap(allPays as PaymentLike[]);
  const p: PaymentLike = { id: crypto.randomUUID(), tenantId: a.tenantId, amount: a.amount, alloc: [], status: "ok", method: a.method, date: a.date };
  allocate(p, (tInv as InvoiceLike[]).filter((i) => i.status !== "void"), paid, a.first);
  const no = (await numberer(a.propertyId, "KW"))();
  const [row] = await db.insert(payments).values({
    id: p.id, propertyId: a.propertyId, tenantId: a.tenantId, no, amount: a.amount, date: a.date, method: a.method,
    note: a.note || "", alloc: p.alloc, status: "ok", gatewayRef: a.gatewayRef || null, gatewayFee: a.gatewayFee || 0, receiptCode: token(9), recordedBy: a.recordedBy || null,
  }).onConflictDoNothing().returning();
  return row;
}
