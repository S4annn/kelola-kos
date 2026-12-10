import Link from "next/link";
import { getPage } from "@/lib/page";
import { own } from "@/lib/server";
import { baseUrl, invoiceLabel, invoiceMessage } from "@/lib/messages";
import { fmtDate, invoiceStatus, remainOf, rp, total, waLink } from "@/lib/billing";
import { Badge, BackLink, KV, PageHead, Section } from "@/components/ui";
import { ConfirmSubmit, CopyButton, MoneyInput, Submit } from "@/components/client";
import { addInvoiceItem, voidInvoice, waiveLateFee } from "../../actions";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { waLogs } from "@/db/schema";
import { stageLabel } from "@/lib/whatsapp";

export default async function TagihanDetail({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getPage();
  const { id } = await params;
  const i = own(ctx.invoices.find((x) => x.id === id), ctx.prop);
  const st = invoiceStatus(i, ctx.paid, ctx.today);
  const tn = ctx.tenant(i.tenantId);
  const base = await baseUrl();
  const payLink = `${base}/bayar/${i.payToken}`;
  const live = i.status !== "void", rem = remainOf(i, ctx.paid), paid = ctx.paid.get(i.id) || 0;
  const pays = ctx.payments.filter((p) => p.status !== "reversed" && p.alloc.some((a) => a.inv === i.id));
  const fee = i.items.find((x) => x.kind === "late_fee");
  const wa = await db.select().from(waLogs).where(eq(waLogs.invoiceId, i.id)).orderBy(asc(waLogs.at));
  return (
    <>
      <BackLink href="/app/tagihan">Tagihan</BackLink>
      <PageHead title={`Tagihan ${i.no}`} sub={<Badge tone={st.tone}>{st.label}</Badge>}
        actions={live && rem > 0 ? <>
          <Link className="btn btn-primary" href={`/app/bayar?tenant=${i.tenantId}&inv=${i.id}`}>Catat bayar</Link>
          <a className="btn btn-wa" href={waLink(tn?.phone, invoiceMessage(ctx, i, base))} target="_blank" rel="noopener">Tagih via WA</a>
        </> : null} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-6">
          <div className="card overflow-hidden">
            <div className="card-pad border-b border-line">
              <KV rows={[["Penghuni", <Link key="t" className="link" href={`/app/penghuni/${i.tenantId}`}>{tn?.name}</Link>], ["Kamar", ctx.room(i.roomId)?.number || "-"], ["Untuk", invoiceLabel(i)], ["Jatuh tempo", fmtDate(i.due)], ...(i.voidReason ? [["Alasan batal", i.voidReason] as [string, string]] : [])]} />
            </div>
            <table className="w-full text-[15px]">
              <thead className="bg-sunk/60 text-left text-[13px] text-muted"><tr><th className="px-5 py-2.5 font-semibold">Rincian</th><th className="px-5 py-2.5 text-right font-semibold">Jumlah</th></tr></thead>
              <tbody className="divide">
                {i.items.map((x, k) => <tr key={k}><td className="px-5 py-3">{x.desc}</td><td className="money px-5 py-3 text-right">{rp(x.amount)}</td></tr>)}
              </tbody>
              <tfoot className="border-t border-line bg-sunk/40">
                <tr><td className="px-5 pt-3">Total</td><td className="money px-5 pt-3 text-right font-semibold">{rp(total(i))}</td></tr>
                <tr><td className="px-5 pt-1">Sudah dibayar</td><td className="money px-5 pt-1 text-right">{rp(paid)}</td></tr>
                <tr className="text-lg font-bold"><td className="px-5 pt-1 pb-4">Sisa</td><td className={`money px-5 pt-1 pb-4 text-right ${rem ? "text-late" : "text-ok"}`}>{rp(rem)}</td></tr>
              </tfoot>
            </table>
          </div>
          {pays.length ? (
            <Section title="Pembayaran untuk tagihan ini">
              <div className="card divide overflow-hidden">
                {pays.map((p) => (
                  <Link key={p.id} href={`/app/pembayaran/${p.id}`} className="row-link"><span className="flex-1"><b>{p.no}</b><span className="block text-[13px] text-muted">{fmtDate(p.date)}</span></span><span className="money font-semibold">{rp(p.alloc.filter((a) => a.inv === i.id).reduce((s, a) => s + a.amt, 0))}</span></Link>
                ))}
              </div>
            </Section>
          ) : null}
        </div>
        <div className="grid content-start gap-4">
          {live && rem > 0 ? (
            <div className="card card-pad">
              <h2>Link bayar untuk penghuni</h2>
              <p className="mt-1 text-[15px] text-muted">{ctx.onlinePay ? "Penghuni bisa bayar online lewat QRIS, transfer bank, atau e-wallet. Status lunas tercatat otomatis." : "Penghuni bisa melihat rincian dan nomor rekening. Aktifkan Midtrans di Pengaturan supaya bisa bayar online."}</p>
              <p className="mt-3 rounded-xl bg-sunk px-3 py-2 text-[13px] break-all">{payLink}</p>
              <div className="mt-3 flex flex-wrap gap-2"><CopyButton text={payLink} label="Salin link" /><a className="btn" href={payLink} target="_blank" rel="noopener">Buka</a></div>
            </div>
          ) : null}
          {wa.length ? (
            <div className="card card-pad">
              <h2>Pengingat WhatsApp otomatis</h2>
              <ul className="mt-2 grid gap-2 text-[15px]">
                {wa.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>{stageLabel(l.stage)}, {fmtDate(l.at.slice(0, 10))}{l.error ? <span className="block text-[13px] text-muted">{l.error}</span> : null}</span>
                    <Badge tone={l.status === "sent" ? "ok" : l.status === "failed" ? "late" : "mute"}>{l.status === "sent" ? "Terkirim" : l.status === "failed" ? "Gagal" : "Dilewati"}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {live ? (
            <form action={addInvoiceItem} className="card card-pad grid gap-3">
              <h2>Tambah rincian</h2>
              <input type="hidden" name="id" value={i.id} />
              <label className="label">Jenis<select name="kind"><option value="charge">Biaya tambahan</option><option value="discount">Potongan harga</option></select></label>
              <label className="label">Keterangan<input name="desc" required maxLength={120} placeholder="Misal: Parkir mobil" /></label>
              <label className="label">Jumlah<MoneyInput name="amount" required /></label>
              <div><Submit className="btn">Tambahkan</Submit></div>
            </form>
          ) : null}
          {live && fee ? (
            <form action={waiveLateFee} className="card card-pad flex flex-wrap items-center justify-between gap-3">
              <input type="hidden" name="id" value={i.id} />
              <span><b>Denda {rp(fee.amount)}</b><span className="hint block">Hapus bila penghuni sudah izin terlambat.</span></span>
              <ConfirmSubmit className="btn" confirm="Tekan lagi untuk hapus">Hapus denda</ConfirmSubmit>
            </form>
          ) : null}
          {live && paid === 0 ? (
            <form action={voidInvoice} className="card card-pad grid gap-3">
              <input type="hidden" name="id" value={i.id} />
              <label className="label">Alasan batal<input name="reason" required maxLength={200} placeholder="Misal: salah input" /></label>
              <div><ConfirmSubmit confirm="Tekan lagi untuk membatalkan">Batalkan tagihan</ConfirmSubmit></div>
            </form>
          ) : null}
        </div>
      </div>
    </>
  );
}
