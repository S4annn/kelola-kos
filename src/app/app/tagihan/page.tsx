import Link from "next/link";
import { getPage } from "@/lib/page";
import { invoiceLabel } from "@/lib/messages";
import { fmtMonth, invoiceStatus, remainOf, rp, total, ym } from "@/lib/billing";
import { Badge, Empty, Icon, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { runEngineNow } from "../actions";

export const metadata = { title: "Tagihan" };
const TABS: [string, string][] = [["open", "Belum lunas"], ["late", "Lewat jatuh tempo"], ["paid", "Lunas"], ["all", "Semua"]];

export default async function Tagihan({ searchParams }: { searchParams: Promise<{ f?: string; bulan?: string }> }) {
  const ctx = await getPage();
  const { f = "open", bulan = "" } = await searchParams;
  let inv = ctx.invoices;
  const months = [...new Set(inv.map((i) => ym(i.due)))].sort().reverse();
  if (bulan) inv = inv.filter((i) => ym(i.due) === bulan);
  const F: Record<string, (i: (typeof inv)[number]) => boolean> = {
    open: (i) => remainOf(i, ctx.paid) > 0,
    late: (i) => remainOf(i, ctx.paid) > 0 && i.due < ctx.today,
    paid: (i) => i.status !== "void" && remainOf(i, ctx.paid) <= 0,
    all: () => true,
  };
  const key = F[f] ? f : "open";
  const rows = inv.filter(F[key]).sort((a, b) => (key === "open" || key === "late" ? (a.due < b.due ? -1 : 1) : a.due > b.due ? -1 : a.due < b.due ? 1 : a.no > b.no ? -1 : 1));
  const qs = (o: Record<string, string>) => "?" + new URLSearchParams({ f: key, ...(bulan ? { bulan } : {}), ...o }).toString();
  return (
    <>
      <PageHead title="Tagihan" sub={<>Tagihan sewa dibuat otomatis 7 hari sebelum jatuh tempo. Belum dibayar: <b className="money text-ink">{rp(inv.filter(F.open).reduce((s, i) => s + remainOf(i, ctx.paid), 0))}</b></>}
        actions={<>
          <Link href="/app/tagihan/pengingat" className="btn btn-wa"><Icon name="wa" className="size-4" /> Kirim pengingat</Link>
          <Link href="/app/bayar" className="btn">Catat pembayaran</Link>
          <Link href="/app/tagihan/baru" className="btn">Tagihan lain</Link>
        </>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <nav className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Saring tagihan">
          {TABS.map(([k, l]) => (
            <Link key={k} href={qs({ f: k })} aria-current={key === k ? "page" : undefined} className={`btn btn-sm shrink-0 ${key === k ? "!border-ink !bg-ink !text-white" : ""}`}>{l} ({inv.filter(F[k]).length})</Link>
          ))}
        </nav>
        <form className="flex gap-2">
          <input type="hidden" name="f" value={key} />
          <label htmlFor="bulan" className="sr-only">Bulan jatuh tempo</label>
          <select id="bulan" name="bulan" defaultValue={bulan} className="min-h-10 py-1.5">
            <option value="">Semua bulan</option>
            {months.map((m) => <option key={m} value={m}>{fmtMonth(m)}</option>)}
          </select>
          <button className="btn btn-sm">Tampilkan</button>
        </form>
        <form action={runEngineNow} className="ml-auto"><Submit className="btn btn-sm" pendingText="Memeriksa">Periksa tagihan baru</Submit></form>
      </div>
      {rows.length ? (
        <div className="card overflow-hidden">
          <div className="hidden grid-cols-[8rem_minmax(0,1.3fr)_4.5rem_minmax(0,1.4fr)_7.5rem_7.5rem_9.5rem] gap-3 border-b border-line bg-sunk/60 px-5 py-2.5 text-[13px] font-semibold text-muted lg:grid">
            <span>No.</span><span>Penghuni</span><span>Kamar</span><span>Untuk</span><span className="text-right">Total</span><span className="text-right">Sisa</span><span>Status</span>
          </div>
          <div className="divide">
            {rows.map((i) => {
              const st = invoiceStatus(i, ctx.paid, ctx.today);
              return (
                <Link key={i.id} href={`/app/tagihan/${i.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 transition hover:bg-sunk/70 sm:px-5 lg:grid-cols-[8rem_minmax(0,1.3fr)_4.5rem_minmax(0,1.4fr)_7.5rem_7.5rem_9.5rem]">
                  <span className="text-[13px] font-semibold text-brand lg:text-sm">{i.no}</span>
                  <span className="row-start-2 font-bold lg:row-start-auto">{ctx.tenant(i.tenantId)?.name}</span>
                  <span className="hidden lg:block">{ctx.room(i.roomId)?.number}</span>
                  <span className="col-span-2 row-start-3 text-[13px] text-muted lg:col-span-1 lg:row-start-auto lg:text-sm">Kamar {ctx.room(i.roomId)?.number}<span className="lg:hidden">, </span><span className="max-lg:inline lg:block">{invoiceLabel(i)}</span></span>
                  <span className="money hidden text-right lg:block">{rp(total(i))}</span>
                  <span className="money row-start-2 text-right font-bold lg:row-start-auto">{rp(remainOf(i, ctx.paid))}</span>
                  <span className="col-start-2 row-start-1 justify-self-end lg:col-start-auto lg:row-start-auto lg:justify-self-start"><Badge tone={st.tone}>{st.label}</Badge></span>
                </Link>
              );
            })}
          </div>
        </div>
      ) : <Empty>{key === "late" ? "Tidak ada tagihan yang lewat jatuh tempo." : "Tidak ada tagihan di kelompok ini."}</Empty>}
    </>
  );
}
