import { NextResponse, type NextRequest } from "next/server";
import ExcelJS from "exceljs";
import { requireProp, loadAll, today } from "@/lib/server";
import { diffDays, remainOf, ym } from "@/lib/billing";
import { invoiceLabel } from "@/lib/messages";

const csv = (rows: (string | number)[][]) => "﻿" + rows.map((r) => r.map((v) => { const s = String(v ?? ""); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(",")).join("\n");
const METHOD: Record<string, string> = { tunai: "Tunai", transfer: "Transfer bank", qris: "QRIS", online: "Online (Midtrans)", deposit: "Potong deposit" };
const safe = (s: string) => s.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "kos";

export async function GET(req: NextRequest) {
  const ctx = await requireProp();
  const { prop } = ctx;
  if (!ctx.can("finance")) return new NextResponse("Tidak punya izin melihat keuangan", { status: 403 });
  const d = await loadAll(prop.id);
  const jenis = req.nextUrl.searchParams.get("jenis");
  const t = today();
  const name = (k: string) => (n: string | undefined | null) => d[k === "t" ? "tenants" : "rooms"].find((x) => x.id === n) as { name?: string; number?: string } | undefined;
  const tn = (id: string) => name("t")(id)?.name || "";
  const rn = (id: string) => name("r")(id)?.number || "";
  if (jenis === "cadangan") {
    if (ctx.role !== "owner") return new NextResponse("Hanya pemilik", { status: 403 });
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
  if (jenis === "xlsx") {
    if (!ctx.plan.def.features.excel) return new NextResponse("Laporan Excel tersedia di paket Juragan ke atas", { status: 402 });
    const wb = new ExcelJS.Workbook();
    wb.creator = "Juragan Kos";
    const money = '"Rp" #,##0';
    const sheet = (title: string, cols: { h: string; w: number; m?: boolean }[], data: (string | number)[][], sumCols: number[] = []) => {
      const ws = wb.addWorksheet(title, { views: [{ state: "frozen", ySplit: 1 }] });
      ws.columns = cols.map((c) => ({ header: c.h, width: c.w, style: c.m ? { numFmt: money } : {} }));
      ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
      data.forEach((r) => ws.addRow(r));
      if (data.length && sumCols.length) {
        const row = ws.addRow(cols.map((_, i) => (i === 0 ? "Total" : "")));
        sumCols.forEach((ci) => { const L = ws.getColumn(ci + 1).letter; row.getCell(ci + 1).value = { formula: `SUM(${L}2:${L}${data.length + 1})` }; });
        row.font = { bold: true };
      }
      ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
      return ws;
    };
    const pays = d.payments.filter((p) => p.status !== "reversed" && ym(p.date) === bulan).sort((a, b) => (a.date < b.date ? -1 : 1));
    sheet("Pembayaran", [{ h: "Tanggal", w: 12 }, { h: "No. kuitansi", w: 18 }, { h: "Penghuni", w: 24 }, { h: "Kamar", w: 8 }, { h: "Cara bayar", w: 18 }, { h: "Jumlah", w: 14, m: true }, { h: "Biaya Midtrans", w: 14, m: true }],
      pays.map((p) => { const inv = d.invoices.find((i) => i.id === p.alloc[0]?.inv); return [p.date, p.no, tn(p.tenantId), inv ? rn(inv.roomId) : "", METHOD[p.method], p.method === "deposit" ? 0 : p.amount, p.gatewayFee || 0]; }), [5, 6]);
    sheet("Pengeluaran", [{ h: "Tanggal", w: 12 }, { h: "Kategori", w: 18 }, { h: "Keterangan", w: 36 }, { h: "Jumlah", w: 14, m: true }],
      d.expenses.filter((e) => ym(e.date) === bulan).sort((a, b) => (a.date < b.date ? -1 : 1)).map((e) => [e.date, e.category, e.description, e.amount]), [3]);
    sheet("Tunggakan per hari ini", [{ h: "No. tagihan", w: 18 }, { h: "Penghuni", w: 24 }, { h: "Kamar", w: 8 }, { h: "No. WA", w: 16 }, { h: "Untuk", w: 26 }, { h: "Jatuh tempo", w: 12 }, { h: "Hari telat", w: 10 }, { h: "Sisa", w: 14, m: true }],
      d.invoices.filter((i) => remainOf(i, d.paid) > 0).sort((a, b) => (a.due < b.due ? -1 : 1)).map((i) => [i.no, tn(i.tenantId), rn(i.roomId), d.tenants.find((x) => x.id === i.tenantId)?.phone || "", invoiceLabel(i), i.due, Math.max(0, diffDays(i.due, t)), remainOf(i, d.paid)]), [7]);
    const active = d.contracts.filter((c) => c.status === "active");
    sheet("Penghuni aktif", [{ h: "Kamar", w: 8 }, { h: "Nama", w: 24 }, { h: "No. WA", w: 16 }, { h: "Mulai", w: 12 }, { h: "Bayar per", w: 10 }, { h: "Harga", w: 14, m: true }, { h: "Deposit", w: 14, m: true }, { h: "Rencana keluar", w: 14 }],
      active.map((c) => [rn(c.roomId), tn(c.tenantId), d.tenants.find((x) => x.id === c.tenantId)?.phone || "", c.start, `${c.months} bln`, c.price, c.deposit, c.endDate || ""]).sort((a, b) => String(a[0]).localeCompare(String(b[0]), "id", { numeric: true })), [5, 6]);
    const buf = await wb.xlsx.writeBuffer();
    return new NextResponse(new Uint8Array(buf as ArrayBuffer), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${safe(prop.name)}-laporan-${bulan}.xlsx"` } });
  }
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
