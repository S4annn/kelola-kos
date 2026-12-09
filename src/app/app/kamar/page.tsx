import Link from "next/link";
import { getPage, type PageCtx } from "@/lib/page";
import { Empty, Icon, PageHead } from "@/components/ui";

type R = PageCtx["rooms"][number];
function state(ctx: PageCtx, r: R): [string, string] {
  if (r.status === "inactive") return ["off", "Tidak disewakan"];
  const c = ctx.activeContractOfRoom(r.id);
  if (c) {
    if (ctx.invoices.some((i) => i.tenantId === c.tenantId && i.status !== "void" && i.due < ctx.today && (ctx.paid.get(i.id) || 0) < i.items.reduce((s, x) => s + x.amount, 0))) return ["telat", "Telat bayar"];
    return ["isi", c.endDate ? "Akan keluar" : "Terisi"];
  }
  if (r.status === "maintenance") return ["servis", "Perbaikan"];
  return ["kosong", "Kosong"];
}

export default async function Kamar() {
  const ctx = await getPage();
  const rooms = [...ctx.rooms].sort((a, b) => a.number.localeCompare(b.number, "id", { numeric: true }));
  const floors = [...new Set(rooms.map((r) => r.floor))].sort((a, b) => a - b);
  const counts = rooms.reduce<Record<string, number>>((m, r) => { const k = state(ctx, r)[0]; m[k] = (m[k] || 0) + 1; return m; }, {});
  const legend: [string, string][] = [["kosong", "Kosong"], ["isi", "Terisi"], ["telat", "Telat bayar"], ["servis", "Perbaikan"]];
  return (
    <>
      <PageHead title="Kamar" sub={`${rooms.length} kamar. Ketuk kartu kamar untuk melihat detailnya.`}
        actions={<><Link href="/app/kamar/tambah" className="btn btn-primary"><Icon name="plus" className="size-4" /> Tambah kamar</Link><Link href="/app/kamar/tipe" className="btn">Tipe kamar</Link></>} />
      {rooms.length ? (
        <>
          <div className="mb-2 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
            {legend.map(([k, l]) => (
              <span key={k} className="inline-flex items-center gap-2"><i className={`door door-${k} pointer-events-none !aspect-auto !h-5 !w-4 !rounded-t-md !rounded-b-sm !p-0 before:!hidden !pt-0`} />{l} <b className="text-ink">{counts[k] || 0}</b></span>
            ))}
          </div>
          {floors.map((f) => (
            <section key={f} className="mt-6">
              <h2 className="mb-3 text-[15px] text-muted">Lantai {f}</h2>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(112px,1fr))]">
                {rooms.filter((r) => r.floor === f).map((r) => {
                  const [k, l] = state(ctx, r);
                  const c = ctx.activeContractOfRoom(r.id);
                  const who = c ? ctx.tenant(c.tenantId)?.name.split(" ")[0] : "";
                  return (
                    <Link key={r.id} href={`/app/kamar/${r.id}`} className={`door door-${k}`} aria-label={`Kamar ${r.number}, ${l}${who ? `, ${who}` : ""}`}>
                      <span className="text-2xl font-extrabold leading-none">{r.number}</span>
                      <span>
                        <span className="block truncate text-[13px] font-medium opacity-90">{who}</span>
                        <span className="block text-[13px] font-bold leading-tight">{l}</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      ) : (
        <Empty action={ctx.types.length ? <Link href="/app/kamar/tambah" className="btn btn-primary">Tambah kamar</Link> : <Link href="/app/kamar/tipe" className="btn btn-primary">Buat tipe kamar</Link>}>
          {ctx.types.length ? "Belum ada kamar. Tambahkan beberapa nomor kamar sekaligus." : "Buat tipe kamar dulu (harga dan fasilitas), lalu tambahkan kamar."}
        </Empty>
      )}
    </>
  );
}
