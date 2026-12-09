import Link from "next/link";
import { getPageWith } from "@/lib/page";
import { priceFor, MONTH_OPTIONS } from "@/lib/billing";
import { BackLink, Empty, PageHead } from "@/components/ui";
import { CheckinForm } from "@/components/checkin-form";
import { checkin } from "../actions";

export const metadata = { title: "Check-in penghuni" };

export default async function Checkin({ searchParams }: { searchParams: Promise<{ room?: string; booking?: string }> }) {
  const ctx = await getPageWith("checkin");
  const { room, booking } = await searchParams;
  const b = ctx.bookings.find((x) => x.id === booking && x.status !== "converted");
  const free = ctx.rooms.filter((r) => r.status === "vacant" && !ctx.activeContractOfRoom(r.id)).sort((a, b) => a.number.localeCompare(b.number, "id", { numeric: true }));
  const opts = free.map((r) => {
    const t = ctx.types.find((x) => x.id === r.typeId);
    const base = r.priceOverride || t?.price || 0;
    const prices = Object.fromEntries(MONTH_OPTIONS.map((m) => [m, priceFor(base, m, t || {})]));
    return { id: r.id, label: `Kamar ${r.number}${t ? ` (${t.name})` : ""}`, deposit: t?.deposit ?? base, prices };
  });
  return (
    <div className="max-w-3xl">
      <BackLink href="/app/penghuni">Penghuni</BackLink>
      <PageHead title="Check-in penghuni" sub="Kontrak dan tagihan pertama dibuat otomatis." />
      {opts.length ? (
        <CheckinForm prefill={b ? { bookingId: b.id, name: b.name, phone: b.phone, email: b.email, start: b.moveIn, months: b.months, dp: b.dpPaid } : undefined} rooms={opts} initial={opts.find((o) => o.id === room)?.id || (b && opts.find((o) => free.find((r) => r.id === o.id)?.typeId === b.typeId)?.id) || opts[0].id} today={ctx.today} fixedDay={ctx.prop.dueMode === "fixed" ? ctx.prop.dueDay : null} action={checkin} />
      ) : (
        <Empty action={<Link href="/app/kamar/tambah" className="btn btn-primary">Tambah kamar</Link>}>Tidak ada kamar kosong yang siap dihuni. Tambahkan kamar, atau ubah status kamar yang selesai diperbaiki.</Empty>
      )}
    </div>
  );
}
