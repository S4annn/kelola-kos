import Link from "next/link";
import { getPage } from "@/lib/page";
import { PM, type Period } from "@/lib/billing";
import { BackLink, Empty, PageHead } from "@/components/ui";
import { CheckinForm } from "@/components/checkin-form";
import { checkin } from "../actions";

export const metadata = { title: "Check-in penghuni" };

export default async function Checkin({ searchParams }: { searchParams: Promise<{ room?: string }> }) {
  const ctx = await getPage();
  const { room } = await searchParams;
  const free = ctx.rooms.filter((r) => r.status === "vacant" && !ctx.activeContractOfRoom(r.id)).sort((a, b) => a.number.localeCompare(b.number, "id", { numeric: true }));
  const opts = free.map((r) => {
    const t = ctx.types.find((x) => x.id === r.typeId);
    const base = r.priceOverride || t?.price || 0;
    const pr = (p: Period, k?: number) => k || base * PM[p];
    return { id: r.id, label: `Kamar ${r.number}${t ? ` (${t.name})` : ""}`, deposit: t?.deposit ?? base, prices: { monthly: base, "3m": pr("3m", t?.p3), "6m": pr("6m", t?.p6), yearly: pr("yearly", t?.p12) } };
  });
  return (
    <div className="max-w-3xl">
      <BackLink href="/app/penghuni">Penghuni</BackLink>
      <PageHead title="Check-in penghuni" sub="Kontrak dan tagihan pertama dibuat otomatis." />
      {opts.length ? (
        <CheckinForm rooms={opts} initial={opts.find((o) => o.id === room)?.id || opts[0].id} today={ctx.today} fixedDay={ctx.prop.dueMode === "fixed" ? ctx.prop.dueDay : null} action={checkin} />
      ) : (
        <Empty action={<Link href="/app/kamar/tambah" className="btn btn-primary">Tambah kamar</Link>}>Tidak ada kamar kosong yang siap dihuni. Tambahkan kamar, atau ubah status kamar yang selesai diperbaiki.</Empty>
      )}
    </div>
  );
}
