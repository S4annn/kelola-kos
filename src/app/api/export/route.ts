import { NextResponse, type NextRequest } from "next/server";
import { requireProp, loadAll, today } from "@/lib/server";
import { diffDays, remainOf, ym } from "@/lib/billing";
import { invoiceLabel } from "@/lib/messages";

const csv = (rows: (string | number)[][]) => "﻿" + rows.map((r) => r.map((v) => { const s = String(v ?? ""); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(",")).join("\n");
const METHOD: Record<string, string> = { tunai: "Tunai", transfer: "Transfer bank", qris: "QRIS", online: "Online (Midtrans)", deposit: "Potong deposit" };
const safe = (s: string) => s.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "kos";

export async function GET(req: NextRequest) {
  const { prop } = await requireProp();
  const d = await loadAll(prop.id);
  const jenis = req.nextUrl.searchParams.get("jenis");
  const t = today();
  const name = (k: string) => (n: string | undefined | null) => d[k === "t" ? "tenants" : "rooms"].find((x) => x.id === n) as { name?: string; number?: string } | undefined;
  const tn = (id: string) => name("t")(id)?.name || "";
  const rn = (id: string) => name("r")(id)?.number || "";
  if (jenis === "cadangan") {
    return new NextResponse(JSON.stringify({ exportedAt: new Date().toISOString(), property: prop, ...d, paid: undefined }, null, 1), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="${safe(prop.name)}-cadangan-${t}.json"` },
    });
  }
  if (jenis === "tunggakan") {
    const rows: (string | number)[][] = [["No. tagihan", "Penghuni", "Kamar", "No. WA", "Untuk", "Jatuh tempo", "Hari telat", "Sisa"]];
    d.invoices.filter((i) => remainOf(i, d.paid) > 0).sort((a, b) => (a.due < b.due ? -1 : 1)).forEach((i) =>
      rows.push([i.no, tn(i.tenantId), rn(i.roomId), d.tenants.find((x) => x.id === i.tenantId)?.phone || "", invoiceLabel(i), i.due, Math.max(0, diffDays(i.due, t)), remainOf(i, d.paid)]));
    return new NextResponse(csv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${safe(prop.name)}-tunggakan-${t}.csv"` } });
  }
  const bulan = req.nextUrl.searchParams.get("bulan") || ym(t);
  if (!/^\d{4}-\d{2}$/.test(bulan)) return new NextResponse("Bulan tidak valid", { status: 400 });
  const rows: (string | number)[][] = [["Tanggal", "Jenis", "Keterangan", "Penghuni", "Kamar", "Cara bayar", "Masuk", "Keluar"]];
  d.payments.filter((p) => p.status !== "reversed" && ym(p.date) === bulan).forEach((p) => {
    const inv = d.invoices.find((i) => i.id === p.alloc[0]?.inv);
    rows.push([p.date, "Pembayaran", p.no, tn(p.tenantId), inv ? rn(inv.roomId) : "", METHOD[p.method], p.method === "deposit" ? 0 : p.amount, 0]);
    if (p.gatewayFee) rows.push([p.date, "Biaya Midtrans", p.no, "", "", "", 0, p.gatewayFee]);
  });
  d.expenses.filter((e) => ym(e.date) === bulan).forEach((e) => rows.push([e.date, "Pengeluaran", e.category + (e.description ? `: ${e.description}` : ""), "", "", "", 0, e.amount]));
  const body = [rows[0], ...rows.slice(1).sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1))];
  return new NextResponse(csv(body), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${safe(prop.name)}-keuangan-${bulan}.csv"` } });
}
