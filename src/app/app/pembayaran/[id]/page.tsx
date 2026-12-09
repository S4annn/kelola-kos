import Link from "next/link";
import { getPage } from "@/lib/page";
import { own } from "@/lib/server";
import { baseUrl, invoiceLabel, receiptMessage } from "@/lib/messages";
import { fmtDate, leftOf, rp, terbilang, waLink } from "@/lib/billing";
import { Badge, BackLink, PageHead } from "@/components/ui";
import { ConfirmSubmit, CopyButton } from "@/components/client";
import { reversePayment } from "../../actions";

const METHOD: Record<string, string> = { tunai: "Tunai", transfer: "Transfer bank", qris: "QRIS", online: "Online (Midtrans)", deposit: "Potong deposit" };

export default async function Pembayaran({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getPage();
  const { id } = await params;
  const p = own(ctx.payments.find((x) => x.id === id), ctx.prop);
  const tn = ctx.tenant(p.tenantId);
  const base = await baseUrl();
  const link = `${base}/k/${p.receiptCode}`;
  const lines = p.alloc.map((a) => ({ i: ctx.invoices.find((x) => x.id === a.inv), amt: a.amt })).filter((x) => x.i);
  const left = leftOf(p);
  return (
    <div className="max-w-2xl">
      <BackLink href={`/app/penghuni/${p.tenantId}`}>{tn?.name}</BackLink>
      <PageHead title="Kuitansi" sub={p.status === "reversed" ? <Badge tone="late">Dibatalkan: {p.reverseReason}</Badge> : `Nomor ${p.no}`}
        actions={p.status !== "reversed" ? <><a className="btn btn-wa" target="_blank" rel="noopener" href={waLink(tn?.phone, receiptMessage(ctx, p, base))}>Kirim via WA</a><CopyButton text={link} label="Salin link kuitansi" /><a className="btn" href={link} target="_blank" rel="noopener">Lihat versi cetak</a></> : null} />
      <div className="card relative overflow-hidden">
        {p.status === "reversed" ? <span aria-hidden="true" className="stamp right-5 top-5 text-[22px] text-late">Batal</span> : <span aria-hidden="true" className="stamp right-5 top-5 text-[22px] text-ok">Diterima<small>{fmtDate(p.date)}</small></span>}
        <div className="border-b-2 border-dashed border-line bg-sunk/60 px-5 py-4 sm:px-6">
          <p className="text-sm font-semibold text-brand-600">{ctx.prop.name}</p>
          <p className="money mt-1 text-3xl font-extrabold">{rp(p.amount)}</p>
          <p className="text-[15px] text-muted italic">{terbilang(p.amount)}</p>
        </div>
        <dl className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-4 gap-y-2.5 px-5 py-4 text-[15px] sm:px-6">
          <dt className="text-muted">Diterima dari</dt><dd className="font-semibold">{tn?.name}</dd>
          <dt className="text-muted">Tanggal</dt><dd>{fmtDate(p.date)}</dd>
          <dt className="text-muted">Cara bayar</dt><dd>{METHOD[p.method]}</dd>
          <dt className="text-muted">Untuk</dt>
          <dd className="grid gap-1">
            {lines.map(({ i, amt }) => <Link key={i!.id} className="link" href={`/app/tagihan/${i!.id}`}>{i!.no}, {invoiceLabel(i!)}: {rp(amt)}</Link>)}
            {left > 0 ? <span>Saldo untuk tagihan berikutnya: {rp(left)}</span> : null}
            {!lines.length && !left ? "-" : null}
          </dd>
          {p.note ? <><dt className="text-muted">Catatan</dt><dd>{p.note}</dd></> : null}
        </dl>
      </div>
      {p.status !== "reversed" && p.method !== "deposit" && p.method !== "online" ? (
        <form action={reversePayment} className="card card-pad mt-6 grid gap-3">
          <h2>Batalkan pembayaran</h2>
          <p className="text-[15px] text-muted">Pembayaran tetap tercatat dengan tanda dibatalkan, dan tagihannya kembali belum lunas.</p>
          <input type="hidden" name="id" value={p.id} />
          <label className="label">Alasan<input name="reason" required maxLength={200} placeholder="Misal: salah input nominal" /></label>
          <div><ConfirmSubmit confirm="Tekan lagi untuk membatalkan">Batalkan pembayaran</ConfirmSubmit></div>
        </form>
      ) : null}
    </div>
  );
}
