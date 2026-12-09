import Link from "next/link";
import { getPageWith } from "@/lib/page";
import { baseUrl } from "@/lib/messages";
import { fmtDate, rp, todayIn, waLink } from "@/lib/billing";
import { Badge, Empty, Icon, PageHead } from "@/components/ui";
import { ConfirmSubmit, CopyButton, Submit } from "@/components/client";
import { bookingAction } from "../actions";

export const metadata = { title: "Booking" };
const ST = { new: { l: "Baru", t: "warn" as const }, approved: { l: "Disetujui", t: "ok" as const }, rejected: { l: "Ditolak", t: "mute" as const }, converted: { l: "Sudah check-in", t: "ok" as const }, cancelled: { l: "Batal", t: "mute" as const } };

export default async function Booking() {
  const ctx = await getPageWith("checkin");
  const base = await baseUrl();
  const p = ctx.prop;
  const url = p.slug ? `${base}/kos/${p.slug}` : null;
  const list = [...ctx.bookings].sort((a, b) => (a.status === "new" ? -1 : b.status === "new" ? 1 : a.createdAt > b.createdAt ? -1 : 1));
  return (
    <>
      <PageHead title="Booking" sub="Calon penghuni yang mendaftar lewat halaman publik kosmu."
        actions={ctx.role === "owner" ? <Link href="/app/booking/halaman" className="btn"><Icon name="globe" className="size-4" /> Atur halaman publik</Link> : null} />
      {p.isPublic && url ? (
        <div className="card card-pad mb-5 flex flex-wrap items-center gap-3">
          <span className="min-w-0 flex-1"><b>Halaman publik aktif</b><span className="block text-[13px] break-all text-muted">{url}</span></span>
          <CopyButton text={url} label="Salin link" className="btn btn-sm" /><a className="btn btn-sm" href={url} target="_blank" rel="noopener">Buka</a>
        </div>
      ) : (
        <div className="hero mb-5"><div className="relative z-10">
          <p className="font-bold">Halaman publik belum aktif</p>
          <p className="mt-1 max-w-xl text-[15px] text-ink/80">Aktifkan supaya calon penghuni bisa melihat kamar kosong, harga, dan fasilitas, lalu booking{p.dpAmount ? " dan membayar DP" : ""} dari HP.</p>
          {ctx.role === "owner" ? <Link href="/app/booking/halaman" className="btn btn-primary mt-4">Aktifkan halaman publik</Link> : null}
        </div></div>
      )}
      {list.length ? (
        <div className="grid gap-3">
          {list.map((b) => {
            const t = ctx.types.find((x) => x.id === b.typeId);
            return (
              <div key={b.id} className="card card-pad">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-bold">{b.name}</p>
                    <p className="text-[15px] text-muted">{t?.name || "Tipe bebas"}, masuk {fmtDate(b.moveIn)}, {b.months} bulan. Daftar {fmtDate(todayIn("Asia/Jakarta", new Date(b.createdAt)))}.</p>
                    {b.note ? <p className="mt-1 text-[15px]">“{b.note}”</p> : null}
                  </div>
                  <div className="flex flex-wrap gap-2"><Badge tone={ST[b.status].t}>{ST[b.status].l}</Badge>{b.dpPaid ? <Badge tone="ok">DP {rp(b.dpPaid)} lunas</Badge> : b.dpAmount ? <Badge tone="mute">DP belum dibayar</Badge> : null}</div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a className="btn btn-wa btn-sm" target="_blank" rel="noopener" href={waLink(b.phone, `Halo ${b.name}, terima kasih sudah booking di ${p.name}. `)}><Icon name="wa" className="size-4" /> {b.phone}</a>
                  {b.status === "new" || b.status === "approved" ? (
                    <>
                      <form action={bookingAction}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="act" value="convert" /><Submit className="btn btn-primary btn-sm">Check-in sekarang</Submit></form>
                      {b.status === "new" ? <form action={bookingAction}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="act" value="approve" /><Submit className="btn btn-sm">Setujui</Submit></form> : null}
                      <form action={bookingAction}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="act" value="reject" /><ConfirmSubmit className="btn btn-danger btn-sm" confirm="Tekan lagi untuk menolak">Tolak</ConfirmSubmit></form>
                    </>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : <Empty>Belum ada booking.</Empty>}
    </>
  );
}
