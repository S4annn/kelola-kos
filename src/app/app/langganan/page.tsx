import { getPageWith } from "@/lib/page";
import { PLANS, yearlyPrice, type Tier } from "@/lib/plans";
import { fmtDate, rp } from "@/lib/billing";
import { syncOrder } from "@/lib/gateway";
import { Badge, Icon, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { startPlanPayment } from "../actions";
import { ownerRoomCount } from "@/lib/server";

export const metadata = { title: "Langganan" };

export default async function Langganan({ searchParams }: { searchParams: Promise<{ order_id?: string }> }) {
  const { order_id } = await searchParams;
  if (order_id) await syncOrder(order_id);
  const ctx = await getPageWith("owner");
  const { def, trial, until } = ctx.plan;
  const ownedProps = ctx.access.filter((a) => a.role === "owner").length;
  const allRooms = await ownerRoomCount(ctx.user.id);
  const ready = Boolean(process.env.PLATFORM_MIDTRANS_SERVER_KEY);
  return (
    <>
      <PageHead title="Langganan" sub={trial ? `Kamu sedang uji coba Juragan Plus sampai ${fmtDate(until)}. Setelah itu otomatis kembali ke paket Gratis bila belum berlangganan.` : def.tier === "gratis" ? "Kamu memakai paket Gratis." : `Paket ${def.name} aktif sampai ${fmtDate(until)}.`} />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="card card-pad"><p className="text-sm text-muted">Paket sekarang</p><p className="text-xl font-bold">{trial ? "Juragan Plus (uji coba)" : def.name}</p></div>
        <div className="card card-pad"><p className="text-sm text-muted">Kamar terpakai (semua kos)</p><p className="text-xl font-bold">{allRooms} <span className="text-base font-semibold text-muted">dari {def.maxRooms}</span></p></div>
        <div className="card card-pad"><p className="text-sm text-muted">Kos milikmu</p><p className="text-xl font-bold">{ownedProps}</p></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {(Object.keys(PLANS) as Tier[]).map((k) => {
          const p = PLANS[k], current = !trial && def.tier === k;
          return (
            <div key={k} className={`card card-pad flex flex-col ${current ? "ring-2 ring-brand" : ""}`}>
              <div className="flex items-center justify-between gap-2"><h2>{p.name}</h2>{current ? <Badge tone="ok">Paket kamu</Badge> : null}</div>
              <p className="text-[15px] text-muted">{p.blurb}</p>
              <p className="mt-3 money text-3xl font-extrabold">{p.monthly ? rp(p.monthly) : "Rp 0"}<span className="text-base font-semibold text-muted"> / bulan</span></p>
              {p.monthly ? <p className="text-[13px] text-muted">atau {rp(yearlyPrice(k))} per tahun (2 bulan gratis)</p> : <p className="text-[13px] text-muted">selamanya</p>}
              <ul className="my-4 grid gap-1.5 text-[15px]">
                <li className="flex gap-2"><Icon name="door" className="mt-0.5 size-4 shrink-0 text-brand" />Sampai {p.maxRooms} kamar</li>
                <li className="flex gap-2"><Icon name="key" className="mt-0.5 size-4 shrink-0 text-brand" />{p.maxStaff ? `${p.maxStaff} akun penjaga` : "Tanpa akun penjaga"}</li>
                <li className="flex gap-2"><Icon name="wa" className="mt-0.5 size-4 shrink-0 text-brand" />{p.features.waAuto ? "Pengingat WhatsApp otomatis" : "Pengingat WhatsApp manual"}</li>
                <li className="flex gap-2"><Icon name="shield" className="mt-0.5 size-4 shrink-0 text-brand" />{p.features.detector ? "Pemeriksaan harian dan email pagi" : "Tanpa pemeriksaan harian"}</li>
                <li className="flex gap-2"><Icon name="globe" className="mt-0.5 size-4 shrink-0 text-brand" />{p.features.booking ? "Halaman publik dan booking DP" : "Tanpa halaman publik"}</li>
                <li className="flex gap-2"><Icon name="download" className="mt-0.5 size-4 shrink-0 text-brand" />{p.features.excel ? "Laporan Excel" : "Laporan CSV"}</li>
              </ul>
              {p.monthly ? (
                <div className="mt-auto grid gap-2">
                  {[1, 12].map((m) => (
                    <form key={m} action={startPlanPayment}><input type="hidden" name="tier" value={k} /><input type="hidden" name="months" value={m} />
                      <Submit className={`btn w-full ${m === 12 ? "btn-primary" : ""}`} pendingText="Membuka pembayaran">{m === 12 ? `Bayar 1 tahun ${rp(yearlyPrice(k))}` : `Bayar 1 bulan ${rp(p.monthly)}`}</Submit>
                    </form>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      {!ready ? <p className="hint mt-4">Pembayaran langganan belum dikonfigurasi pengelola aplikasi (PLATFORM_MIDTRANS_SERVER_KEY).</p> : null}
      <p className="hint mt-2">Membayar saat paket masih aktif akan menambah masa aktif dari tanggal berakhirnya. Data tidak pernah dihapus saat paket berakhir, hanya fitur paket yang tidak bisa dipakai.</p>
    </>
  );
}
