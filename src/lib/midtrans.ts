import { createHash } from "node:crypto";

const base = (prod: boolean) => (prod ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com");
const apiBase = (prod: boolean) => (prod ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com");
const authHeader = (serverKey: string) => "Basic " + Buffer.from(serverKey + ":").toString("base64");

export type SnapRequest = {
  orderId: string;
  amount: number;
  customer: { name: string; phone?: string; email?: string };
  items: { id: string; name: string; price: number; quantity: number }[];
  finishUrl: string;
};

/** Buat transaksi Snap. Mengembalikan URL halaman bayar Midtrans. */
export async function createSnap(serverKey: string, production: boolean, r: SnapRequest) {
  const res = await fetch(`${base(production)}/snap/v1/transactions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: authHeader(serverKey) },
    body: JSON.stringify({
      transaction_details: { order_id: r.orderId, gross_amount: r.amount },
      item_details: r.items.map((i) => ({ ...i, name: i.name.slice(0, 50) })),
      customer_details: { first_name: r.customer.name.slice(0, 40), phone: r.customer.phone || undefined, email: r.customer.email || undefined },
      callbacks: { finish: r.finishUrl },
      expiry: { unit: "hours", duration: 24 },
    }),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as { token?: string; redirect_url?: string; error_messages?: string[] };
  if (!res.ok || !body.redirect_url) throw new Error(body.error_messages?.join(", ") || `Midtrans menolak permintaan (${res.status})`);
  return { token: body.token!, redirectUrl: body.redirect_url };
}

/** Cek status transaksi langsung ke Midtrans (dipakai untuk memastikan notifikasi). */
export async function getStatus(serverKey: string, production: boolean, orderId: string) {
  const res = await fetch(`${apiBase(production)}/v2/${encodeURIComponent(orderId)}/status`, {
    headers: { Accept: "application/json", Authorization: authHeader(serverKey) },
    cache: "no-store",
  });
  return (await res.json()) as MidtransNotification;
}

export type MidtransNotification = {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
  transaction_status: string;
  fraud_status?: string;
  payment_type?: string;
  transaction_id?: string;
  transaction_time?: string;
  settlement_time?: string;
};

export function signatureFor(n: Pick<MidtransNotification, "order_id" | "status_code" | "gross_amount">, serverKey: string) {
  return createHash("sha512").update(n.order_id + n.status_code + n.gross_amount + serverKey).digest("hex");
}
export const verifySignature = (n: MidtransNotification, serverKey: string) => signatureFor(n, serverKey) === n.signature_key;

/** Lunas bila settlement, atau capture kartu yang diterima. */
export function isPaid(n: MidtransNotification) {
  if (n.transaction_status === "settlement") return true;
  if (n.transaction_status === "capture") return !n.fraud_status || n.fraud_status === "accept";
  return false;
}

export const PAYMENT_TYPE_LABEL: Record<string, string> = {
  qris: "QRIS", gopay: "GoPay", shopeepay: "ShopeePay", bank_transfer: "Transfer bank (VA)", echannel: "Mandiri Bill",
  credit_card: "Kartu kredit", cstore: "Gerai retail", akulaku: "Akulaku", kredivo: "Kredivo", other_qris: "QRIS",
};
