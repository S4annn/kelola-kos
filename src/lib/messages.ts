import "server-only";
import { headers } from "next/headers";
import { diffDays, fillTemplate, fmtDate, remainOf, rp, total, type InvoiceLike } from "@/lib/billing";
import type { PageCtx } from "@/lib/page";
import type { Payment } from "@/db/schema";

export async function baseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export const invoiceLabel = (i: Pick<InvoiceLike, "type" | "periodStart" | "periodEnd" | "items">) =>
  i.type === "rent" ? `${fmtDate(i.periodStart)} s.d. ${fmtDate(i.periodEnd)}` : i.items[0]?.desc || "Tagihan lain";

export type MsgCtx = Pick<PageCtx, "today" | "tenant" | "room" | "prop" | "templates" | "paid">;

export function invoiceMessage(ctx: MsgCtx, i: InvoiceLike & { payToken: string }, base: string, kind?: "pengingat") {
  const late = diffDays(i.due, ctx.today);
  const fee = i.items.find((x) => x.kind === "late_fee");
  const v = {
    nama: ctx.tenant(i.tenantId)?.name || "",
    kamar: ctx.room(i.roomId)?.number || "",
    kos: ctx.prop.name,
    periode: i.type === "rent" ? `periode ${invoiceLabel(i)}` : invoiceLabel(i),
    total: rp(total(i)),
    sisa: rp(remainOf(i, ctx.paid)),
    jatuh_tempo: fmtDate(i.due),
    hari: String(Math.max(0, late)),
    denda: fee ? `Termasuk denda ${rp(fee.amount)}. ` : "",
    rekening: ctx.prop.bank || "rekening pemilik kos",
    link_bayar: `${base}/bayar/${i.payToken}`,
    kapan: late === 0 ? "hari ini" : late === -1 ? "besok" : `${-late} hari lagi`,
  };
  const tpl = late > 0 ? ctx.templates.telat : kind === "pengingat" ? ctx.templates.pengingat : ctx.templates.tagihan;
  return fillTemplate(tpl, v).trim();
}

export function receiptMessage(ctx: PageCtx, p: Payment, base: string) {
  const inv = p.alloc.map((a) => ctx.invoices.find((x) => x.id === a.inv)).filter(Boolean);
  return fillTemplate(ctx.templates.lunas, {
    nama: ctx.tenant(p.tenantId)?.name || "",
    jumlah: rp(p.amount),
    kamar: ctx.room(inv[0]?.roomId)?.number || ctx.room(ctx.activeContractOfTenant(p.tenantId)?.roomId)?.number || "",
    tanggal: fmtDate(p.date),
    kuitansi: p.no,
    link_kuitansi: `${base}/k/${p.receiptCode}`,
  });
}
