import Link from "next/link";
import { auth } from "@/auth";
import { Icon } from "@/components/ui";

const features: { icon: string; title: string; body: string }[] = [
  { icon: "receipt", title: "Tagihan jalan sendiri", body: "Tagihan sewa dibuat 7 hari sebelum jatuh tempo, lengkap dengan prorata bulan pertama dan denda keterlambatan sesuai aturanmu." },
  { icon: "wallet", title: "Penghuni bayar online", body: "Tiap tagihan punya link bayar Midtrans: QRIS, transfer bank, dan e-wallet. Begitu lunas, status tagihan berubah sendiri." },
  { icon: "wa", title: "Tagih lewat WhatsApp", body: "Pesan tagihan dan pengingat sudah terisi nama, nominal, dan link bayar. Tinggal tekan kirim." },
  { icon: "door", title: "Denah kamar sekilas", body: "Semua kamar tampil sebagai pelat pintu: kosong, terisi, telat bayar, atau sedang diperbaiki." },
  { icon: "people", title: "Check-in dan keluar rapi", body: "Data penghuni, kontak darurat, deposit, dan hitungan pengembalian deposit saat keluar tercatat jelas." },
  { icon: "chart", title: "Laporan bulanan", body: "Uang masuk, pengeluaran, laba, dan tunggakan per umur. Bisa diunduh sebagai CSV untuk Excel." },
];

const demoDoors: [string, string, string][] = [
  ["101", "isi", "Terisi"], ["102", "kosong", "Kosong"], ["103", "telat", "Telat bayar"], ["104", "isi", "Terisi"],
  ["201", "isi", "Terisi"], ["202", "servis", "Perbaikan"], ["203", "isi", "Terisi"], ["204", "kosong", "Kosong"],
];

export default async function Landing() {
  const session = await auth();
  const cta = session?.user ? { href: "/app", label: "Buka dasbor" } : { href: "/masuk", label: "Masuk dengan Google" };
  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-6 pb-14 lg:grid-cols-[1.05fr_1fr] lg:pt-14">
        <div>
          <h1 className="text-[34px] leading-[1.08] sm:text-[48px]">Urus kos dari HP: kamar, tagihan, dan pembayaran di satu tempat.</h1>
          <p className="mt-4 max-w-xl text-lg text-muted">Kelola Kos membuat tagihan setiap bulan, mengirim pengingat lewat WhatsApp, dan menerima pembayaran online dari penghuni.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={cta.href} className="btn btn-primary min-h-12 px-6 text-base">{cta.label}</Link>
            <a href="#fitur" className="btn min-h-12 px-6 text-base">Lihat fitur</a>
          </div>
        </div>
        <div className="hero" aria-label="Contoh tampilan denah kamar">
          <p className="relative z-10 mb-3 text-sm font-semibold text-brand-600">Contoh tampilan denah kamar</p>
          <div className="relative z-10 grid grid-cols-4 gap-2.5 sm:gap-3">
            {demoDoors.map(([n, k, l]) => (
              <div key={n} className={`door door-${k} pointer-events-none`}>
                <span className="text-xl font-bold sm:text-2xl">{n}</span>
                <span className="text-[11px] font-bold leading-tight sm:text-xs">{l}</span>
              </div>
            ))}
          </div>
          <div className="card relative z-10 mt-4 flex items-center justify-between gap-3 p-3.5">
            <div>
              <p className="text-sm font-bold">Tagihan kamar 103</p>
              <p className="text-[13px] text-muted">Telat 4 hari, termasuk denda</p>
            </div>
            <span className="btn btn-wa btn-sm pointer-events-none">Tagih via WA</span>
          </div>
        </div>
      </section>

      <section id="fitur" className="mx-auto max-w-6xl scroll-mt-6 px-5 pb-16">
        <h2 className="text-2xl sm:text-3xl">Yang dikerjakan aplikasi ini untukmu</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="card card-pad">
              <span className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand ring-1 ring-brand-100"><Icon name={f.icon} /></span>
              <h3 className="mt-3 text-base font-bold">{f.title}</h3>
              <p className="mt-1 text-[15px] text-muted">{f.body}</p>
            </div>
          ))}
        </div>
        <div className="card mt-8 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
          <div>
            <p className="text-lg font-bold">Mulai dari kos pertamamu</p>
            <p className="text-muted">Masuk dengan akun Google, isi nama kos, lalu tambahkan kamar. Ada data contoh untuk mencoba.</p>
          </div>
          <Link href={cta.href} className="btn btn-primary">{cta.label}</Link>
        </div>
      </section>
    </>
  );
}
