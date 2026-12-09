import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { activity } from "@/db/schema";
import { getPageWith } from "@/lib/page";
import { Badge, Empty, PageHead } from "@/components/ui";

export const metadata = { title: "Log aktivitas" };
const fmt = (iso: string) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export default async function Aktivitas({ searchParams }: { searchParams: Promise<{ siapa?: string }> }) {
  const ctx = await getPageWith("owner");
  const { siapa } = await searchParams;
  let rows = await db.select().from(activity).where(eq(activity.propertyId, ctx.prop.id)).orderBy(desc(activity.at)).limit(400);
  const actors = [...new Map(rows.map((r) => [r.actorId || r.role, r.actorName || r.role])).entries()];
  if (siapa) rows = rows.filter((r) => (r.actorId || r.role) === siapa);
  return (
    <>
      <PageHead title="Log aktivitas" sub="Semua perubahan di kos ini: siapa, kapan, dan apa. Tidak bisa diubah atau dihapus." />
      <form className="mb-4 flex gap-2">
        <label htmlFor="siapa" className="sr-only">Saring pelaku</label>
        <select id="siapa" name="siapa" defaultValue={siapa || ""} className="max-w-[260px]"><option value="">Semua orang</option>{actors.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <button className="btn">Tampilkan</button>
      </form>
      {rows.length ? (
        <div className="card divide overflow-hidden">
          {rows.slice(0, 200).map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-5">
              <span className="w-28 shrink-0 text-[13px] text-muted">{fmt(r.at)}</span>
              <span className="min-w-0 flex-1 basis-56 text-[15px]"><b>{r.actorName || (r.role === "tenant" ? "Penghuni" : "Sistem")}</b> {r.summary}</span>
              <Badge tone={r.role === "staff" ? "warn" : r.role === "tenant" ? "ok" : "mute"}>{r.role === "staff" ? "Penjaga" : r.role === "owner" ? "Pemilik" : r.role === "tenant" ? "Penghuni" : "Sistem"}</Badge>
            </div>
          ))}
        </div>
      ) : <Empty>Belum ada aktivitas.</Empty>}
    </>
  );
}
