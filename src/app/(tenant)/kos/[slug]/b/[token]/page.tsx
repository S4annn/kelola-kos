import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { bookings, gatewayOrders, properties, roomTypes, ownerSettings } from "@/db/schema";
import { fmtDate, rp, waLink } from "@/lib/billing";
import { syncOrder } from "@/lib/gateway";
import { Badge, Icon } from "@/components/ui";
import { Submit } from "@/components/client";
import { payBookingDp } from "../../../../actions";

export const metadata = { title: "Status booking", robots: { index: false } };
const ST = { new: ["Menunggu konfirmasi", "warn"], approved: ["Disetujui", "ok"], rejected: ["Ditolak", "late"], converted: ["Sudah check-in", "ok"], cancelled: ["Dibatalkan", "mute"] } as const;

export default async function StatusBooking({ params, searchParams }: { params: Promise<{ slug: string; token: string }>; searchParams: Promise<{ order_id?: string; gagal?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  if (sp.order_id) await syncOrder(sp.order_id);
  const [b] = await db.select().from(bookings).where(eq(bookings.token, token));
  if (!b) notFound();
  const [p] = await db.select().from(properties).where(eq(properties.id, b.propertyId));
  const [ty] = b.typeId ? await db.select().from(roomTypes).where(eq(roomTypes.id, b.typeId)) : [];
  const [st] = await db.select().from(ownerSettings).where(eq(ownerSettings.userId, p.ownerId));
  const online = Boolean(st?.midtransServerKeyEnc);
  const orders = await db.select().from(gatewayOrders).where(eq(gatewayOrders.bookingId, b.id));
  const [label, tone] = ST[b.status];
  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <div className="card overflow-hidden">
        <div className="hero !rounded-none !border-0 !shadow-none"><div className="relative z-10">
          <p className="text-sm font-semibold text-brand-600">{p.name}</p>
          <h1 className="mt-1 text-2xl">Booking terkirim</h1>
          <p className="text-[15px] text-ink/75">Terima kasih, {b.name.split(" ")[0]}. Simpan halaman ini untuk melihat statusnya.</p>
          <div className="mt-3"><Badge tone={tone}>{label}</Badge></div>
        </div></div>
        <dl className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] gap-x-4 gap-y-2 p-5 text-[15px]">
          <dt className="text-muted">Tipe kamar</dt><dd>{ty?.name || "-"}</dd>
          <dt className="text-muted">Tanggal masuk</dt><dd>{fmtDate(b.moveIn)}</dd>
          <dt className="text-muted">Lama sewa</dt><dd>{b.months} bulan</dd>
          {b.dpAmount ? <><dt className="text-muted">DP</dt><dd>{rp(b.dpAmount)} {b.dpPaid ? <Badge tone="ok">Lunas</Badge> : <Badge tone="warn">Belum dibayar</Badge>}</dd></> : null}
        </dl>
        <div className="grid gap-3 border-t border-line p-5">
          {sp.gagal ? <p role="alert" className="rounded-xl bg-late-50 p-3 text-[15px] font-semibold text-late">{sp.gagal === "nonaktif" ? "Pembayaran online belum aktif di kos ini. Hubungi pengelola untuk membayar DP." : "Halaman pembayaran belum bisa dibuka. Coba lagi beberapa saat lagi."}</p> : null}
          {sp.order_id && !b.dpPaid && orders.some((o) => o.status === "pending") ? <p className="rounded-xl bg-warn-50 p-3 text-[15px] text-warn">Pembayaran DP belum kami terima. Bila sudah membayar, muat ulang halaman ini dalam beberapa menit.</p> : null}
          {b.dpAmount && !b.dpPaid && online && (b.status === "new" || b.status === "approved") ? (
            <form action={payBookingDp}><input type="hidden" name="token" value={token} /><Submit className="btn btn-primary min-h-12 w-full text-base" pendingText="Membuka halaman bayar">Bayar DP {rp(b.dpAmount)}</Submit></form>
          ) : null}
          {p.phone ? <a className="btn btn-wa" target="_blank" rel="noopener" href={waLink(p.phone, `Halo, saya ${b.name}. Saya sudah booking ${ty?.name || "kamar"} untuk masuk ${fmtDate(b.moveIn)}.`)}><Icon name="wa" className="size-4" /> Hubungi pengelola</a> : null}
          <a className="btn" href={`/kos/${p.slug}`}>Kembali ke halaman kos</a>
        </div>
      </div>
    </div>
  );
}
