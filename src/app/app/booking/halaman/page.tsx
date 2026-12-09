import Link from "next/link";
import { getPageWith } from "@/lib/page";
import { baseUrl } from "@/lib/messages";
import { BackLink, PageHead } from "@/components/ui";
import { MoneyInput, Submit } from "@/components/client";
import { savePublicPage } from "../../actions";

export const metadata = { title: "Halaman publik" };

export default async function Halaman() {
  const ctx = await getPageWith("owner");
  const p = ctx.prop;
  const base = await baseUrl();
  const suggest = p.slug || p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return (
    <div className="max-w-2xl">
      <BackLink href="/app/booking">Booking</BackLink>
      <PageHead title="Halaman publik kos" sub="Halaman yang bisa kamu bagikan di WhatsApp, Instagram, atau Google Maps." />
      {!ctx.plan.def.features.booking ? <p className="mb-4 rounded-xl bg-warn-50 p-3 text-[15px] text-warn">Halaman publik dan booking tersedia di paket Juragan ke atas. <Link className="link" href="/app/langganan">Lihat paket</Link></p> : null}
      <form action={savePublicPage} className="card card-pad grid gap-4">
        <label className="flex items-start gap-3 text-[15px]"><input type="checkbox" name="isPublic" defaultChecked={p.isPublic} /><span><b>Tampilkan halaman publik</b><span className="hint block">Berisi nama kos, alamat, tipe kamar, harga, fasilitas, jumlah kamar kosong, dan peraturan. Data penghuni tidak pernah ditampilkan.</span></span></label>
        <label className="label">Alamat halaman
          <div className="flex items-center gap-0 overflow-hidden rounded-xl border border-line bg-sunk"><span className="shrink-0 px-3 text-[14px] text-muted">{base.replace(/^https?:\/\//, "")}/kos/</span><input name="slug" defaultValue={suggest} className="!rounded-none !border-0 !shadow-none" maxLength={60} /></div>
        </label>
        <label className="label">Deskripsi<textarea name="description" rows={5} maxLength={3000} defaultValue={p.description} placeholder="Lokasi strategis, jarak ke kampus, fasilitas bersama, suasana kos" /></label>
        <label className="label">DP booking<MoneyInput name="dpAmount" defaultValue={p.dpAmount || undefined} /><span className="hint">Kosongkan bila booking tanpa DP. DP dibayar lewat Midtrans{ctx.onlinePay ? "" : " (aktifkan dulu di Pengaturan)"} dan otomatis dipotong dari tagihan pertama saat check-in.</span></label>
        <div><Submit>Simpan</Submit></div>
      </form>
      <p className="hint mt-4">Harga dan fasilitas diambil dari tipe kamar. Peraturan diambil dari Pengaturan.</p>
    </div>
  );
}
