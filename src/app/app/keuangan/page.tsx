import Link from "next/link";
import { getPageWith } from "@/lib/page";
import { diffDays, fmtDate, fmtMonth, mk, parts, remainOf, rp, total, ym, depositItem } from "@/lib/billing";
import { Empty, Icon, PageHead, Section, Stat } from "@/components/ui";
import { ConfirmSubmit } from "@/components/client";
import { deleteExpense } from "../actions";

export const metadata = { title: "Keuangan" };
const METHOD: Record<string, string> = { tunai: "Tunai", transfer: "Transfer bank", qris: "QRIS", online: "Online (Midtrans)", deposit: "Potong deposit" };

function Bars({ data }: { data: [string, number][] }) {
  const max = Math.max(1, ...data.map((d) => d[1]));
  return (
    <div className="card divide overflow-hidden">
      {data.sort((a, b) => b[1] - a[1]).map(([k, v]) => (
        <div key={k} className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-5">
          <span className="truncate text-[15px]">{k}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-sunk ring-1 ring-line" aria-hidden="true"><i className="block h-full rounded-full bg-gradient-to-r from-brand to-[#ee7a52]" style={{ width: `${(v / max) * 100}%` }} /></span>
          <span className="money text-right font-semibold">{rp(v)}</span>
        </div>
      ))}
    </div>
  );
}

export default async function Keuangan({ searchParams }: { searchParams: Promise<{ bulan?: string }> }) {
  const ctx = await getPageWith("finance");
  const { bulan } = await searchParams;
  const [Y, M] = parts(ctx.today);
  const opts = Array.from({ length: 24 }, (_, k) => ym(mk(Y, M - k, 1)));
  const mo = bulan && /^\d{4}-\d{2}$/.test(bulan) ? bulan : ym(ctx.today);
  const pays = ctx.payments.filter((p) => p.status !== "reversed" && ym(p.date) === mo);
  const cashP = pays.filter((p) => p.method !== "deposit");
  const cash = cashP.reduce((s, p) => s + p.amount, 0);
  let depIn = 0;
  for (const p of cashP) for (const a of p.alloc) { const i = ctx.invoices.find((x) => x.id === a.inv); const d = i && depositItem(i); if (d && total(i) > 0) depIn += (a.amt * d.amount) / total(i); }
  depIn = Math.round(depIn);
  const fees = cashP.reduce((s, p) => s + p.gatewayFee, 0);
  const depUsed = pays.filter((p) => p.method === "deposit").reduce((s, p) => s + p.amount, 0);
  const exps = ctx.expenses.filter((e) => ym(e.date) === mo).sort((a, b) => (a.date > b.date ? -1 : 1));
  const expSum = exps.reduce((s, e) => s + e.amount, 0) + fees;
  const income = cash - depIn + depUsed;
  const byCat = Object.entries(exps.reduce<Record<string, number>>((m, e) => ((m[e.category] = (m[e.category] || 0) + e.amount), m), fees ? { "Biaya Midtrans": fees } : {}));
  const byMet = Object.entries(cashP.reduce<Record<string, number>>((m, p) => ((m[METHOD[p.method]] = (m[METHOD[p.method]] || 0) + p.amount), m), {}));
  const open = ctx.invoices.filter((i) => remainOf(i, ctx.paid) > 0);
  const aging: [string, (d: number) => boolean][] = [["Belum jatuh tempo", (d) => d <= 0], ["Telat 1 sampai 7 hari", (d) => d >= 1 && d <= 7], ["Telat 8 sampai 30 hari", (d) => d >= 8 && d <= 30], ["Telat lebih dari 30 hari", (d) => d > 30]];
  return (
    <>
      <PageHead title="Keuangan" sub={`Ringkasan ${fmtMonth(mo)}. Uang deposit yang masih dititipkan tidak dihitung sebagai pendapatan.`}
        actions={<>
          <Link className="btn btn-primary" href="/app/keuangan/pengeluaran"><Icon name="plus" className="size-4" /> Catat pengeluaran</Link>
          {ctx.plan.def.features.excel ? <a className="btn btn-primary" href={`/api/export?jenis=xlsx&bulan=${mo}`}><Icon name="download" className="size-4" /> Excel bulan ini</a> : null}
          <a className="btn" href={`/api/export?jenis=bulan&bulan=${mo}`}><Icon name="download" className="size-4" /> CSV bulan ini</a>
          <a className="btn" href="/api/export?jenis=tunggakan"><Icon name="download" className="size-4" /> CSV tunggakan</a>
        </>} />
      <form className="mb-4 flex gap-2">
        <label htmlFor="bulan" className="sr-only">Bulan laporan</label>
        <select id="bulan" name="bulan" defaultValue={mo} className="max-w-[220px]">{opts.map((m) => <option key={m} value={m}>{fmtMonth(m)}</option>)}</select>
        <button className="btn">Tampilkan</button>
      </form>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Uang masuk" value={rp(cash)} note={`${cashP.length} pembayaran`} />
        <Stat label="Pendapatan" value={rp(income)} note={`deposit masuk ${rp(depIn)}, terpakai ${rp(depUsed)}`} />
        <Stat label="Pengeluaran" value={rp(expSum)} note={fees ? `termasuk biaya Midtrans ${rp(fees)}` : `${exps.length} catatan`} />
        <Stat label="Laba bersih" value={rp(income - expSum)} tone={income - expSum < 0 ? "hot" : "ok"} note="pendapatan dikurangi pengeluaran" />
      </div>
      <div className="grid gap-x-6 lg:grid-cols-2">
        <Section title="Pengeluaran per kategori">{byCat.length ? <Bars data={byCat} /> : <Empty>Belum ada pengeluaran bulan ini.</Empty>}</Section>
        <Section title="Uang masuk per cara bayar">{byMet.length ? <Bars data={byMet} /> : <Empty>Belum ada pembayaran bulan ini.</Empty>}</Section>
      </div>
      <Section title="Tunggakan berdasarkan umur">
        <div className="card overflow-hidden">
          <table className="w-full text-[15px]">
            <thead className="bg-sunk/60 text-left text-[13px] text-muted"><tr><th className="px-4 py-2.5 font-semibold sm:px-5">Umur</th><th className="px-4 py-2.5 text-right font-semibold">Tagihan</th><th className="px-4 py-2.5 text-right font-semibold sm:px-5">Jumlah</th></tr></thead>
            <tbody className="divide">
              {aging.map(([l, fn]) => { const g = open.filter((i) => fn(diffDays(i.due, ctx.today))); return <tr key={l}><td className="px-4 py-3 sm:px-5">{l}</td><td className="px-4 py-3 text-right">{g.length}</td><td className="money px-4 py-3 text-right font-semibold sm:px-5">{rp(g.reduce((s, i) => s + remainOf(i, ctx.paid), 0))}</td></tr>; })}
            </tbody>
          </table>
        </div>
      </Section>
      <div className="grid gap-x-6 lg:grid-cols-2">
        <Section title="Catatan pengeluaran">
          {exps.length ? (
            <div className="card divide overflow-hidden">
              {exps.map((e) => (
                <div key={e.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                  <span className="min-w-0 flex-1"><b>{e.category}</b><span className="block text-[13px] text-muted">{fmtDate(e.date)}{e.description ? `, ${e.description}` : ""}</span></span>
                  <span className="money font-semibold">{rp(e.amount)}</span>
                  <form action={deleteExpense}><input type="hidden" name="id" value={e.id} /><ConfirmSubmit className="btn btn-danger btn-sm" confirm="Yakin?">Hapus</ConfirmSubmit></form>
                </div>
              ))}
            </div>
          ) : <Empty>Belum ada catatan pengeluaran di bulan ini.</Empty>}
        </Section>
        <Section title="Pembayaran diterima">
          {pays.length ? (
            <div className="card divide overflow-hidden">
              {pays.sort((a, b) => (a.date > b.date ? -1 : 1)).map((p) => (
                <Link key={p.id} href={`/app/pembayaran/${p.id}`} className="row-link"><span className="min-w-0 flex-1"><b>{ctx.tenant(p.tenantId)?.name}</b><span className="block text-[13px] text-muted">{p.no}, {fmtDate(p.date)}, {METHOD[p.method]}</span></span><span className="money font-semibold">{rp(p.amount)}</span></Link>
              ))}
            </div>
          ) : <Empty>Belum ada pembayaran di bulan ini.</Empty>}
        </Section>
      </div>
    </>
  );
}
