import Link from "next/link";
import { getPage } from "@/lib/page";
import { remainOf, rp, leftOf } from "@/lib/billing";
import { Badge, Empty, Icon, PageHead } from "@/components/ui";

export const metadata = { title: "Penghuni" };

export default async function Penghuni({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const ctx = await getPage();
  const { tab = "aktif", q = "" } = await searchParams;
  const list = ctx.tenants.map((t) => ({ t, c: ctx.activeContractOfTenant(t.id) }));
  const act = list.filter((x) => x.c), old = list.filter((x) => !x.c);
  const qq = q.trim().toLowerCase();
  const rows = (tab === "lama" ? old : act)
    .filter((x) => !qq || `${x.t.name} ${x.t.phone} ${x.c ? ctx.room(x.c.roomId)?.number : ""}`.toLowerCase().includes(qq))
    .sort((a, b) => a.t.name.localeCompare(b.t.name));
  const tabs: [string, string, number][] = [["aktif", "Aktif", act.length], ["lama", "Pernah tinggal", old.length]];
  return (
    <>
      <PageHead title="Penghuni" sub={`${act.length} penghuni aktif.`} actions={<Link className="btn btn-primary" href="/app/checkin"><Icon name="plus" className="size-4" /> Check-in penghuni</Link>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <nav className="flex gap-1.5" aria-label="Kelompok penghuni">
          {tabs.map(([k, l, n]) => (
            <Link key={k} href={`/app/penghuni?tab=${k}`} aria-current={tab === k ? "page" : undefined}
              className={`btn btn-sm ${tab === k ? "!border-ink !bg-ink !text-white" : ""}`}>{l} ({n})</Link>
          ))}
        </nav>
        <form className="flex min-w-0 flex-1 basis-60 gap-2" role="search">
          <input type="hidden" name="tab" value={tab} />
          <label htmlFor="q" className="sr-only">Cari penghuni</label>
          <input id="q" name="q" type="search" defaultValue={q} placeholder="Cari nama, nomor WA, atau kamar" />
          <button className="btn">Cari</button>
        </form>
      </div>
      {rows.length ? (
        <div className="card divide overflow-hidden">
          {rows.map(({ t, c }) => {
            const own = ctx.invoices.filter((i) => i.tenantId === t.id);
            const owe = own.reduce((s, i) => s + remainOf(i, ctx.paid), 0);
            const late = own.some((i) => remainOf(i, ctx.paid) > 0 && i.due < ctx.today);
            const credit = ctx.payments.filter((p) => p.tenantId === t.id && p.status !== "reversed").reduce((s, p) => s + Math.max(0, leftOf(p)), 0);
            return (
              <Link key={t.id} href={`/app/penghuni/${t.id}`} className="row-link">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 font-bold text-brand ring-1 ring-brand-100" aria-hidden="true">{t.name.trim().charAt(0).toUpperCase()}</span>
                <span className="min-w-0 flex-1"><b>{t.name}</b><span className="block truncate text-[13px] text-muted">{c ? `Kamar ${ctx.room(c.roomId)?.number}` : "Sudah keluar"}{t.phone ? `, ${t.phone}` : ""}</span></span>
                {owe ? <span className="text-right"><span className="money block font-bold">{rp(owe)}</span><Badge tone={late ? "late" : "warn"}>{late ? "Lewat jatuh tempo" : "Belum dibayar"}</Badge></span>
                  : credit ? <Badge tone="ok">Saldo {rp(credit)}</Badge> : <Badge tone="ok">Lunas</Badge>}
              </Link>
            );
          })}
        </div>
      ) : <Empty>{q ? "Tidak ada penghuni yang cocok dengan pencarian." : tab === "lama" ? "Belum ada penghuni yang pernah keluar." : "Belum ada penghuni aktif."}</Empty>}
    </>
  );
}
