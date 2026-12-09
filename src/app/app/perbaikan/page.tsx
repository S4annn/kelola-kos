import Link from "next/link";
import { getPageWith } from "@/lib/page";
import { diffDays, rp } from "@/lib/billing";
import { Badge, Empty, Icon, PageHead } from "@/components/ui";

export const metadata = { title: "Perbaikan" };
const COLS: [string, string][] = [["new", "Baru"], ["work", "Dikerjakan"], ["wait", "Menunggu barang"], ["done", "Selesai"]];

export default async function Perbaikan() {
  const ctx = await getPageWith("tickets");
  const all = ctx.tickets;
  return (
    <>
      <PageHead title="Perbaikan" sub="Laporan kerusakan dan perawatan. Kolom Selesai menampilkan 30 hari terakhir."
        actions={<Link href="/app/perbaikan/baru" className="btn btn-primary"><Icon name="plus" className="size-4" /> Laporkan kerusakan</Link>} />
      {all.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {COLS.map(([k, l]) => {
            let g = all.filter((x) => x.status === k);
            if (k === "done") g = g.filter((x) => diffDays(x.doneAt || x.createdAt, ctx.today) <= 30);
            g.sort((a, b) => Number(b.urgency === "high") - Number(a.urgency === "high") || (a.createdAt < b.createdAt ? -1 : 1));
            return (
              <section key={k} className="rounded-2xl bg-sunk/70 p-3 ring-1 ring-line">
                <h2 className="mb-2 flex items-center justify-between px-1 text-[15px]">{l}<span className="badge badge-mute">{g.length}</span></h2>
                <div className="grid gap-2">
                  {g.length ? g.map((x) => (
                    <Link key={x.id} href={`/app/perbaikan/${x.id}`} className="card block p-3 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
                      <p className="font-bold">{x.title}</p>
                      <p className="text-[13px] text-muted">{x.roomId ? `Kamar ${ctx.room(x.roomId)?.number}` : "Area umum"}, {diffDays(x.createdAt, ctx.today)} hari lalu</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">{x.urgency === "high" ? <Badge tone="late">Mendesak</Badge> : null}{x.cost ? <Badge tone="mute">{rp(x.cost)}</Badge> : null}</div>
                    </Link>
                  )) : <p className="px-1 py-2 text-sm text-muted">Kosong</p>}
                </div>
              </section>
            );
          })}
        </div>
      ) : <Empty action={<Link href="/app/perbaikan/baru" className="btn btn-primary">Laporkan kerusakan</Link>}>Belum ada laporan kerusakan.</Empty>}
    </>
  );
}
