import Link from "next/link";
import type { CSSProperties } from "react";
import { auth } from "@/auth";
import { Icon } from "@/components/ui";
import { InstallButton } from "@/components/pwa";
import { KosBuilding, type BRoom } from "@/components/building";
import { rp } from "@/lib/billing";
import { PLANS, TRIAL_DAYS, yearlyPrice, type Tier } from "@/lib/plans";

const demoRooms: BRoom[] = [
  ["101", 1, "isi"], ["102", 1, "kosong"], ["103", 1, "telat"], ["104", 1, "isi"], ["105", 1, "isi"], ["106", 1, "isi"],
  ["201", 2, "isi"], ["202", 2, "servis"], ["203", 2, "isi"], ["204", 2, "kosong"], ["205", 2, "isi"], ["206", 2, "isi"],
  ["301", 3, "isi"], ["302", 3, "isi"], ["303", 3, "kosong"], ["304", 3, "isi"], ["305", 3, "isi"], ["306", 3, "isi"],
].map(([number, floor, state]) => ({ number, floor, state } as BRoom));

const demoAlerts: [string, string, string][] = [
  ["high", "Uang tunai Rp 1.450.000 dipegang penjaga 9 hari", "3 pembayaran tunai belum disetor"],
  ["high", "Tagihan kamar 204 dibatalkan oleh penjaga", "Dibatalkan pukul 23.12"],
  ["medium", "Harga kamar 105 di bawah harga tipe", "Rp 900.000, harga tipe Rp 1.100.000"],
  ["low", "Kamar 202 berstatus perbaikan 18 hari", "Kamar tidak menghasilkan sewa"],
];

const month: [string, string, string, string][] = [
  ["7 hari sebelum", "H-7", "Tagihan terbit sendiri", "Lengkap dengan prorata, harga 1 sampai 12 bulan, dan link bayar. Pesan WA tinggal kirim."],
  ["Jatuh tempo", "10", "Penghuni bayar dari HP", "QRIS, transfer bank, atau e-wallet lewat Midtrans milikmu. Kuitansi dan status lunas tercatat otomatis."],
  ["Lewat tempo", "13", "Denda dihitung", "Sesuai aturanmu, per hari atau sekali. Pengingat kedua sudah berisi nominal terbaru."],
  ["Setiap malam", "23.00", "Catatan penjaga diperiksa", "Uang tunai yang belum disetor, pembatalan, dan potongan harga masuk email pagimu."],
  ["Akhir bulan", "31", "Laporan Excel jadi", "Pembayaran, pengeluaran, tunggakan, dan penghuni aktif dalam satu file."],
  ["Saat keluar", "H", "Deposit dihitung", "Potongan, tunggakan, dan saldo lebih bayar dihitung, sisanya tinggal dikembalikan."],
];

const features: [string, string, string[]][] = [
  ["door", "Kamar dan penghuni", ["Denah kamar per lantai", "Tipe kamar, harga, fasilitas", "Check-in, kontrak, deposit", "Data dan kontak penghuni"]],
  ["receipt", "Tagihan dan pembayaran", ["Tagihan sewa otomatis", "Sewa 1 sampai 12 bulan", "Denda telat bayar", "Bayar online dan kuitansi digital"]],
  ["wallet", "Keuangan kos", ["Uang masuk dan pengeluaran", "Daftar tunggakan", "Laba rugi per bulan", "Laporan Excel"]],
  ["shield", "Penjaga dan keamanan", ["Akun penjaga dengan izin", "Setoran uang tunai", "Log aktivitas", "Pemeriksaan harian"]],
];

const faq: [string, string][] = [
  ["Apakah penghuni harus memasang aplikasi?", "Tidak. Penghuni menerima link portal pribadi lewat WhatsApp dan membukanya di browser HP. Tidak perlu daftar atau membuat password."],
  ["Uang pembayaran online masuk ke mana?", "Ke akun Midtrans milikmu sendiri, lalu dicairkan Midtrans ke rekening bankmu. Juragan Kos tidak pernah memegang uang sewa."],
  ["Bagaimana penjaga kos masuk ke aplikasi?", "Kamu mendaftarkan email Google penjaga dan memilih apa saja yang boleh ia kerjakan. Penjaga masuk dengan akun Google itu dan hanya melihat menu yang kamu izinkan."],
  ["Apa yang diperiksa setiap hari?", "Uang tunai yang terlalu lama dipegang penjaga, pembatalan tagihan, pembalikan pembayaran, potongan denda, harga sewa di bawah harga tipe, pembayaran bertanggal mundur, pengeluaran besar, kamar yang lama dalam perbaikan, dan tunggakan lebih dari 30 hari."],
  ["Apa yang terjadi kalau masa langganan habis?", "Akunmu kembali ke paket Gratis. Data tidak dihapus. Fitur paket seperti akun penjaga dan halaman booking berhenti sampai kamu memperpanjang."],
  ["Bisa untuk lebih dari satu kos?", "Bisa. Satu akun bisa mengelola beberapa kos, dan batas kamar paket dihitung dari semua kos milikmu."],
];

export default async function Landing() {
  const session = await auth();
  const cta = session?.user ? { href: "/app", label: "Buka dasbor" } : { href: "/masuk", label: "Masuk dengan Google" };
  const tiers = Object.keys(PLANS) as Tier[];
  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-6 px-5 pt-10 pb-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:pt-16">
        <div>
          <p className="inline-flex items-center gap-2 text-[15px] font-semibold text-brand"><span className="size-2 rounded-full bg-lamp shadow-[0_0_10px_var(--color-lamp)]" />Aplikasi manajemen kos-kosan</p>
          <h1 className="mt-3 text-[36px] sm:text-[52px]">Urus kos-kosan dari HP, tanpa buku catatan.</h1>
          <p className="mt-4 max-w-xl text-lg text-muted">Catat kamar dan penghuni, buat tagihan sewa otomatis, terima pembayaran online, kirim pengingat lewat WhatsApp, dan lihat laporan keuangan kos. Semua dalam satu aplikasi untuk pemilik kos.</p>
          <ul className="mt-5 flex max-w-xl flex-wrap gap-2 text-[14px] font-semibold">
            {["Denah kamar", "Data penghuni", "Tagihan otomatis", "Bayar online", "Pengingat WA", "Laporan keuangan", "Akun penjaga"].map((x) => <li key={x} className="rounded-full bg-white/80 px-3 py-1.5 ring-1 ring-line">{x}</li>)}
          </ul>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={cta.href} className="btn btn-primary min-h-12 px-6 text-base">{cta.label}</Link>
            <a href="#harga" className="btn min-h-12 px-6 text-base">Lihat harga</a>
          </div>
          <p className="mt-4 text-[15px] text-muted">{TRIAL_DAYS} hari semua fitur Juragan Plus, tanpa kartu kredit.</p>
          <div className="mt-3"><InstallButton className="btn btn-sm" /></div>
        </div>
        <div className="relative">
          <KosBuilding rooms={demoRooms} demoRoom="103" className="mx-auto max-w-[600px]" overlays={[
            { room: "103", side: "left", className: "demo-late-chip", node: <span className="chip"><span className="size-2.5 rounded-full bg-late" /><span><b>Kamar 103 telat 4 hari</b><span className="block text-muted">Rp 1.150.000 termasuk denda</span></span></span> },
            { room: "103", side: "left", className: "demo-chip", node: <span className="chip"><span className="grid size-7 place-items-center rounded-full bg-ok-50 text-ok"><Icon name="check" className="size-4" /></span><span><b>Rp 1.150.000 masuk</b><span className="block text-muted">Kamar 103, lewat QRIS</span></span></span> },
            { room: "204", side: "right", className: "hidden sm:block", node: <span className="chip bob-2"><span className="size-2.5 rounded-full bg-glass" /><span><b>Kamar 204 kosong</b><span className="block text-muted">Tampil di halaman booking</span></span></span> },
          ]} />
          <p className="mt-1 text-center text-[12px] text-muted">Contoh tampilan dengan data rekaan</p>
        </div>
      </section>

      <section id="fitur" className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-16">
        <h2 className="text-[28px] sm:text-[36px]">Semua yang diurus pemilik kos</h2>
        <p className="mt-2 max-w-2xl text-[17px] text-muted">Dari kamar pertama sampai laporan akhir bulan, untuk kos putra, putri, campur, maupun pasutri.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(([icon, title, items]) => (
            <div key={title} className="card reveal p-5">
              <span className="grid size-11 place-items-center rounded-2xl bg-brand-50 text-brand ring-1 ring-brand-100"><Icon name={icon} /></span>
              <h3 className="mt-4 text-[19px] font-bold">{title}</h3>
              <ul className="mt-3 grid gap-2 text-[15px] text-muted">
                {items.map((x) => <li key={x} className="flex gap-2"><Icon name="check" className="mt-0.5 size-4 shrink-0 text-ok" />{x}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="px-2 sm:px-4">
        <div className="relative mx-auto max-w-[1200px] overflow-hidden rounded-[32px] px-5 py-14 text-white sm:px-10" style={{ background: "radial-gradient(600px 400px at 85% 0%, rgb(245 185 65 / .22), transparent 70%), linear-gradient(160deg, #0e6b57, #083f35)" }}>
          <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
            <div className="reveal">
              <p className="text-sm font-bold text-lamp">Pantau penjaga kos</p>
              <h2 className="mt-2 text-[30px] leading-tight text-white sm:text-[40px]">Kos dijaga orang lain? Uang sewa tetap terpantau.</h2>
              <p className="mt-4 text-[17px] text-white/75">Setiap tindakan penjaga tercatat: siapa mencatat pembayaran, siapa membatalkan tagihan, siapa menurunkan harga. Setiap malam aplikasi memeriksa catatan itu dan mengirim ringkasan ke emailmu.</p>
              <ul className="mt-6 grid gap-2.5 text-[15px] text-white/90">
                <li className="flex gap-2.5"><Icon name="cash" className="mt-0.5 size-5 shrink-0 text-lamp" />Setoran tunai penjaga dengan selisih yang tercatat</li>
                <li className="flex gap-2.5"><Icon name="list" className="mt-0.5 size-5 shrink-0 text-lamp" />Log aktivitas lengkap per orang</li>
                <li className="flex gap-2.5"><Icon name="key" className="mt-0.5 size-5 shrink-0 text-lamp" />Izin penjaga bisa dipilih satu per satu</li>
              </ul>
            </div>
            <div className="rounded-3xl bg-white/95 p-4 text-ink shadow-[0_30px_60px_-30px_rgb(0_0_0/.6)] sm:p-5" aria-label="Contoh hasil pemeriksaan">
              <p className="mb-3 flex items-center gap-2 font-display font-bold"><Icon name="shield" className="size-5 text-brand" /> Perlu dicek pagi ini</p>
              <div className="grid gap-2">
                {demoAlerts.map(([sev, title, detail], i) => (
                  <div key={title} className="reveal flex items-start gap-3 rounded-2xl bg-bg p-3 ring-1 ring-line" style={{ animationRangeStart: `entry ${i * 8}%` } as CSSProperties}>
                    <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${sev === "high" ? "bg-late shadow-[0_0_8px_var(--color-late)]" : sev === "medium" ? "bg-lamp" : "bg-muted/60"}`} />
                    <span className="min-w-0"><b className="text-[15px]">{title}</b><span className="block text-[13px] text-muted">{detail}</span></span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[12px] text-muted">Contoh tampilan dengan data rekaan.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-5 py-16 md:grid-cols-2">
        <div className="card reveal relative overflow-hidden p-6 sm:p-8">
          <h2 className="text-[26px] sm:text-[30px]">Penghuni bayar sewa lewat HP</h2>
          <p className="mt-2 text-[16px] text-muted">Satu link pribadi per penghuni lewat WhatsApp: bayar tagihan, unduh kuitansi, lapor kerusakan, ajukan keluar. Tanpa install, tanpa password.</p>
          <div aria-hidden="true" className="relative mx-auto mt-8 h-[300px] max-w-[260px]">
            <div className="absolute inset-x-6 top-0 bottom-[-40px] rounded-[30px] border-[7px] border-ink bg-bg p-4 shadow-[var(--shadow-lift)]">
              <p className="text-[11px] font-semibold text-brand">Kos Melati</p>
              <p className="font-display text-[18px] font-bold">Halo, Citra</p>
              <div className="mt-3 rounded-2xl bg-white p-3 ring-1 ring-line"><p className="text-[10px] text-muted">Yang perlu dibayar</p><p className="money text-[20px] font-bold">Rp 1.100.000</p><span className="btn btn-primary pointer-events-none mt-2 !min-h-8 w-full text-[12px]">Bayar</span></div>
              <div className="mt-2 grid gap-1.5 text-[11px]"><span className="rounded-xl bg-white px-3 py-2 ring-1 ring-line">Kuitansi November</span><span className="rounded-xl bg-white px-3 py-2 ring-1 ring-line">Lapor kerusakan</span></div>
            </div>
            <span className="chip bob absolute top-16 -left-4"><span className="grid size-6 place-items-center rounded-full bg-ok-50 text-ok"><Icon name="check" className="size-3.5" /></span>Kuitansi terkirim</span>
            <span className="chip bob-2 absolute top-44 -right-6"><Icon name="wrench" className="size-4 text-warn" />Keran bocor dilaporkan</span>
          </div>
        </div>
        <div className="card reveal relative overflow-hidden p-6 sm:p-8">
          <h2 className="text-[26px] sm:text-[30px]">Promosikan kamar kosong</h2>
          <p className="mt-2 text-[16px] text-muted">Halaman kosmu sendiri untuk dibagikan di Instagram, WhatsApp, atau Google Maps. Harga dan kamar kosong selalu sesuai data. Calon penghuni booking dan bayar DP dari HP.</p>
          <div aria-hidden="true" className="relative mt-8 rounded-3xl bg-bg p-4 ring-1 ring-line">
            <div className="flex items-start justify-between gap-3"><div><p className="font-display text-lg font-bold">Kos Melati</p><p className="text-[13px] text-muted">Jl. Kaliurang km 7</p></div><span className="badge badge-ok">3 kamar kosong</span></div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
              <div className="rounded-2xl bg-white p-3 ring-1 ring-line"><b>Standar</b><p className="money font-bold">Rp 900.000</p><p className="text-muted">Kasur, lemari, wifi</p></div>
              <div className="rounded-2xl bg-white p-3 ring-1 ring-line"><b>KM dalam</b><p className="money font-bold">Rp 1.250.000</p><p className="text-muted">AC, kamar mandi dalam</p></div>
            </div>
            <span className="btn btn-primary pointer-events-none mt-3 w-full">Booking kamar</span>
            <span className="chip bob absolute -top-5 right-4"><span className="grid size-6 place-items-center rounded-full bg-lamp-soft text-warn"><Icon name="calendar" className="size-3.5" /></span>Booking baru, DP lunas</span>
          </div>
          <p className="mt-4 text-[15px] text-muted">Saat check-in, data booking dan DP terisi sendiri.</p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16">
        <h2 className="text-[28px] sm:text-[36px]">Yang dikerjakan aplikasi setiap bulan</h2>
        <p className="mt-2 max-w-2xl text-[17px] text-muted">Pekerjaan rutin mengelola kos yang biasanya dicatat manual di buku atau Excel.</p>
        <ol className="relative mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {month.map(([when, day, title, body]) => (
            <li key={title} className="card reveal relative p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-12 min-w-12 place-items-center rounded-2xl bg-brand px-2 font-display text-[18px] font-bold text-white shadow-[0_8px_18px_-10px_rgb(14_107_87/.9)]">{day}</span>
                <span className="text-[13px] font-semibold text-muted">{when}</span>
              </div>
              <p className="mt-4 font-display text-[19px] font-bold">{title}</p>
              <p className="mt-1 text-[15px] text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="harga" className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-16">
        <h2 className="text-[28px] sm:text-[36px]">Harga</h2>
        <p className="mt-2 max-w-2xl text-[17px] text-muted">Bayar bulanan, atau bayar 10 bulan untuk pemakaian setahun. Biaya transaksi Midtrans untuk pembayaran penghuni dibayar ke Midtrans, bukan ke kami.</p>
        <div className="card mt-8 overflow-x-auto p-2 sm:p-4">
          <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-[15px]">
            <thead>
              <tr>
                <th className="w-[34%] p-3" />
                {tiers.map((k) => (
                  <th key={k} className="p-3 align-bottom">
                    <span className="block font-display text-lg font-bold">{PLANS[k].name}</span>
                    <span className="money block text-[28px] font-bold">{PLANS[k].monthly ? rp(PLANS[k].monthly) : "Rp 0"}</span>
                    <span className="block text-[13px] font-normal text-muted">{PLANS[k].monthly ? `per bulan, atau ${rp(yearlyPrice(k))} per tahun` : "selamanya"}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="[&_td]:border-t [&_td]:border-line [&_td]:p-3 [&_th]:border-t [&_th]:border-line [&_th]:p-3 [&_th]:font-semibold">
              <tr><th>Cocok untuk</th>{tiers.map((k) => <td key={k}>{PLANS[k].blurb}</td>)}</tr>
              <tr><th>Jumlah kamar</th>{tiers.map((k) => <td key={k}>sampai {PLANS[k].maxRooms}</td>)}</tr>
              <tr><th>Akun penjaga</th>{tiers.map((k) => <td key={k}>{PLANS[k].maxStaff || "-"}</td>)}</tr>
              <tr><th>Tagihan, WA, pembayaran online, portal penghuni</th>{tiers.map((k) => <td key={k}><Icon name="check" className="size-5 text-ok" /></td>)}</tr>
              <tr><th>Pemeriksaan harian dan email</th>{tiers.map((k) => <td key={k}>{PLANS[k].features.detector ? <Icon name="check" className="size-5 text-ok" /> : "-"}</td>)}</tr>
              <tr><th>Halaman publik dan booking DP</th>{tiers.map((k) => <td key={k}>{PLANS[k].features.booking ? <Icon name="check" className="size-5 text-ok" /> : "-"}</td>)}</tr>
              <tr><th>Laporan</th>{tiers.map((k) => <td key={k}>{PLANS[k].features.excel ? "Excel dan CSV" : "CSV"}</td>)}</tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 pb-16">
        <h2 className="text-[28px] sm:text-[36px]">Pertanyaan</h2>
        <div className="mt-6 grid gap-3">
          {faq.map(([q, a]) => (
            <details key={q} className="card group p-4 sm:p-5">
              <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-3 font-semibold">{q}<span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-50 text-brand transition group-open:rotate-45">+</span></summary>
              <p className="mt-2 text-[15px] text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="px-2 pb-10 sm:px-4">
        <div className="hero mx-auto grid max-w-[1200px] items-center gap-6 sm:p-10 md:grid-cols-[1.2fr_1fr]">
          <div className="relative z-10">
            <h2 className="text-[28px] leading-tight sm:text-[38px]">Mulai kelola kos-kosanmu hari ini.</h2>
            <p className="mt-3 text-[17px] text-muted">Coba dulu dengan data kos contoh, lalu masukkan kamar dan penghuni kosmu sendiri. Bisa dipasang di HP seperti aplikasi biasa.</p>
            <Link href={cta.href} className="btn btn-primary mt-6 min-h-12 px-6 text-base">{session?.user ? "Buka dasbor" : `Coba ${TRIAL_DAYS} hari`}</Link>
          </div>
          <KosBuilding rooms={demoRooms.slice(0, 8).map((r) => ({ ...r, floor: r.floor, state: r.state === "telat" ? "isi" : r.state }))} className="mx-auto w-full max-w-[340px]" />
        </div>
      </section>
    </>
  );
}
