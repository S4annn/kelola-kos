import Link from "next/link";
import { getPageWith } from "@/lib/page";
import { own } from "@/lib/server";
import { remainOf, rp } from "@/lib/billing";
import { invoiceLabel } from "@/lib/messages";
import { BackLink, Empty, PageHead } from "@/components/ui";
import { MoneyInput, Submit } from "@/components/client";
import { recordPayment } from "../actions";

export const metadata = { title: "Catat pembayaran" };

export default async function Bayar({ searchParams }: { searchParams: Promise<{ tenant?: string; inv?: string }> }) {
  const ctx = await getPageWith("payment");
  const { tenant, inv } = await searchParams;
  if (!tenant) {
    const list = ctx.tenants.filter((t) => ctx.activeContractOfTenant(t.id) || ctx.invoices.some((i) => i.tenantId === t.id && remainOf(i, ctx.paid) > 0)).sort((a, b) => a.name.localeCompare(b.name));
    return (
      <div className="max-w-2xl">
        <BackLink href="/app/tagihan">Tagihan</BackLink>
        <PageHead title="Catat pembayaran" sub="Pilih penghuni yang membayar." />
        {list.length ? (
          <div className="card divide overflow-hidden">
            {list.map((t) => {
              const owe = ctx.invoices.filter((i) => i.tenantId === t.id).reduce((s, i) => s + remainOf(i, ctx.paid), 0);
              const c = ctx.activeContractOfTenant(t.id);
              return <Link key={t.id} href={`/app/bayar?tenant=${t.id}`} className="row-link"><span className="flex-1"><b>{t.name}</b><span className="block text-[13px] text-muted">{c ? `Kamar ${ctx.room(c.roomId)?.number}` : "Sudah keluar"}</span></span><span className={`money font-bold ${owe ? "text-late" : "text-muted"}`}>{rp(owe)}</span></Link>;
            })}
          </div>
        ) : <Empty>Belum ada penghuni.</Empty>}
      </div>
    );
  }
  const t = own(ctx.tenants.find((x) => x.id === tenant), ctx.prop);
  const open = ctx.invoices.filter((i) => i.tenantId === t.id && remainOf(i, ctx.paid) > 0).sort((a, b) => (a.due < b.due ? -1 : 1));
  const first = open.find((i) => i.id === inv) || open[0];
  const owe = open.reduce((s, i) => s + remainOf(i, ctx.paid), 0);
  return (
    <div className="max-w-xl">
      <BackLink href={`/app/penghuni/${t.id}`}>{t.name}</BackLink>
      <PageHead title="Catat pembayaran" sub={`${t.name}. Total tunggakan ${rp(owe)}.`} />
      <form action={recordPayment} className="card card-pad grid gap-4">
        <input type="hidden" name="tenantId" value={t.id} />
        {open.length ? (
          <label className="label">Bayar untuk
            <select name="invoiceId" defaultValue={first?.id}>
              {open.map((i) => <option key={i.id} value={i.id}>{i.no}: {invoiceLabel(i)} (sisa {rp(remainOf(i, ctx.paid))})</option>)}
            </select>
            <span className="hint">Bila uangnya lebih, sisanya dipakai untuk tagihan lain dari yang paling lama, lalu disimpan sebagai saldo.</span>
          </label>
        ) : <p className="rounded-xl bg-ok-50 p-3 text-[15px] text-ok">Tidak ada tunggakan. Pembayaran ini akan disimpan sebagai saldo untuk tagihan berikutnya.</p>}
        <label className="label">Jumlah diterima<MoneyInput name="amount" required defaultValue={first ? remainOf(first, ctx.paid) : undefined} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">Tanggal<input type="date" name="date" required defaultValue={ctx.today} /></label>
          <label className="label">Cara bayar<select name="method"><option value="transfer">Transfer bank</option><option value="tunai">Tunai</option><option value="qris">QRIS</option></select></label>
        </div>
        <label className="label">Catatan<input name="note" maxLength={200} placeholder="Misal: transfer dari rekening orang tua" /></label>
        <div><Submit>Simpan pembayaran</Submit></div>
      </form>
    </div>
  );
}
