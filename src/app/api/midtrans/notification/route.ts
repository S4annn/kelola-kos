import { NextResponse, type NextRequest } from "next/server";
import { applyMidtrans } from "@/lib/gateway";
import type { MidtransNotification } from "@/lib/midtrans";

/** Notification URL Midtrans. Tanda tangan diverifikasi dengan server key pemilik kos. */
export async function POST(req: NextRequest) {
  let n: MidtransNotification;
  try { n = await req.json(); } catch { return NextResponse.json({ ok: false, reason: "body bukan JSON" }, { status: 400 }); }
  if (!n?.order_id || !n.signature_key || !n.status_code || !n.gross_amount) return NextResponse.json({ ok: false, reason: "data tidak lengkap" }, { status: 400 });
  const r = await applyMidtrans(n, { trusted: false });
  if (!r.ok && r.reason === "tanda tangan tidak cocok") return NextResponse.json(r, { status: 403 });
  // Order yang tidak dikenal (misalnya tes dari dashboard Midtrans) tetap dijawab 200 supaya tidak dikirim ulang terus.
  return NextResponse.json(r, { status: 200 });
}
