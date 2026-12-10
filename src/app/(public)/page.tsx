import Link from "next/link";
import { auth } from "@/auth";
import { Icon } from "@/components/ui";
import { rp } from "@/lib/billing";
import { PLANS, TRIAL_DAYS, yearlyPrice, type Tier } from "@/lib/plans";

const demoDoors: [string, string, string][] = [
  ["101", "isi", "Terisi"], ["102", "kosong", "Kosong"], ["103", "telat", "Telat bayar"], ["104", "isi", "Terisi"],
  ["201", "isi", "Terisi"], ["202", "servis", "Perbaikan"], ["203", "isi", "Terisi"], ["204", "kosong", "Kosong"],
];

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
  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-6 pb-16 lg:grid-cols-[1.05fr_1fr] lg:pt-14">
        <div>
          <h1 className="text-[34px] leading-[1.08] sm:text-[50px]">Kos jalan rapi, walau kamu tidak di lokasi.</h1>
          <p className="mt-4 max-w-xl text-lg text-muted">Juragan Kos membuat tagihan, menerima pembayaran online, dan setiap pagi memberi tahu kamu kalau ada yang janggal dengan uang atau kamar yang dipegang penjaga.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={cta.href} className="btn btn-primary min-h-12 px-6 text-base">{cta.label}</Link>
            <a href="#harga" className="btn min-h-12 px-6 text-base">Lihat harga</a>
          </div>
          <p className="mt-4 text-[15px] text-muted">Akun baru mendapat {TRIAL_DAYS} hari semua fitur Juragan Plus, tanpa kartu kredit.</p>
        </div>
        <div className="hero" aria-label="Contoh tampilan denah kamar">
          <p className="relative z-10 mb-3 text-sm font-semibold text-brand-600">Contoh denah kamar</p>
          <div className="relative z-10 grid grid-cols-4 gap-2.5 sm:gap-3">
            {demoDoors.map(([n, k, l], i) => (
              <div key={n} className={`door door-${k} drop pointer-events-none ${n === "103" ? "demo-door" : ""}`} style={{ "--d": `${0.08 * i}s` } as React.CSSProperties} aria-hidden="true">
                <span className="text-xl font-bold sm:text-2xl">{n}</span>
                {n === "103" ? (
                  <span className="grid text-[11px] font-bold leading-tight sm:text-xs"><span className="demo-late [grid-area:1/1]">{l}</span><span className="demo-paid [grid-area:1/1]">Terisi</span></span>
                ) : <span className="text-[11px] font-bold leading-tight sm:text-xs">{l}</span>}
              </div>
            ))}
          </div>
          <div className="card relative z-10 mt-4 overflow-hidden p-3.5" aria-label="Contoh tagihan kamar 103 yang dibayar lewat QRIS lalu tercatat lunas">
            <p className="text-sm font-bold">Tagihan kamar 103, Desember</p>
            <p className="money text-xl font-bold">Rp 1.150.000</p>
            <div className="mt-1 grid text-[13px]">
              <span className="demo-late [grid-area:1/1] text-late">Telat 4 hari, termasuk denda Rp 50.000</span>
              <span className="demo-paid [grid-area:1/1] text-ok">Dibayar lewat QRIS, kuitansi terkirim</span>
            </div>
            <span aria-hidden="true" className="stamp demo-stamp right-4 top-3 text-[20px] text-ok">Lunas</span>
          </div>
        </div>
      </section>

      <section className="bg-ink py-16 text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="text-sm font-bold text-gold">Pemeriksaan harian</p>
            <h2 className="mt-2 text-[28px] leading-tight text-white sm:text-[36px]">Tahu lebih dulu sebelum uang kos bocor.</h2>
            <p className="mt-4 text-[17px] text-white/75">Setiap tindakan penjaga tercatat: siapa mencatat pembayaran, siapa membatalkan tagihan, siapa menurunkan harga. Setiap malam aplikasi memeriksa catatan itu dan mengirim ringkasan ke emailmu. Kamu cukup menandai yang sudah dicek.</p>
            <ul className="mt-6 grid gap-2 text-[15px] text-white/85">
              <li className="flex gap-2"><Icon name="cash" className="mt-0.5 size-5 shrink-0 text-gold" />Setoran tunai penjaga dengan selisih yang tercatat</li>
              <li className="flex gap-2"><Icon name="list" className="mt-0.5 size-5 shrink-0 text-gold" />Log aktivitas lengkap per orang</li>
              <li className="flex gap-2"><Icon name="key" className="mt-0.5 size-5 shrink-0 text-gold" />Izin penjaga bisa dipilih satu per satu</li>
            </ul>
          </div>
          <div className="rounded-lg bg-surface p-4 text-ink shadow-[var(--shadow-lift)] sm:p-5" aria-label="Contoh hasil pemeriksaan">
            <p className="mb-3 flex items-center gap-2 font-bold"><Icon name="shield" className="size-5 text-brand" /> Perlu dicek pagi ini</p>
            <div className="grid gap-2">
              {demoAlerts.map(([sev, title, detail]) => (
                <div key={title} className="flex items-start gap-3 rounded-2xl bg-sunk p-3 ring-1 ring-line">
                  <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${sev === "high" ? "bg-late" : sev === "medium" ? "bg-warn" : "bg-muted"}`} />
                  <span className="min-w-0"><b className="text-[15px]">{title}</b><span className="block text-[13px] text-muted">{detail}</span></span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[12px] text-muted">Contoh tampilan dengan data rekaan.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="card drop-scroll grid items-center gap-6 p-5 sm:grid-cols-[minmax(0,1fr)_200px] sm:p-7">
          <div>
            <h2 className="text-2xl sm:text-[28px]">Penghuni punya portal sendiri</h2>
            <p className="mt-2 text-[16px] text-muted">Satu link pribadi per penghuni, dikirim lewat WhatsApp. Dari situ penghuni membayar tagihan, mengunduh kuitansi, melaporkan kerusakan, membaca pengumuman, dan mengajukan rencana keluar. Pertanyaan &quot;bulan ini berapa, Bu?&quot; berkurang.</p>
          </div>
          <div aria-hidden="true" className="mx-auto w-[200px] rounded-[26px] border-[6px] border-ink bg-bg p-3 shadow-[var(--shadow-lift)] rotate-2">
            <p className="text-[11px] font-semibold text-brand-600">Kos Melati</p>
            <p className="font-serif text-[17px] font-semibold">Halo, Citra</p>
            <p className="mt-2 text-[10px] text-muted">Yang perlu dibayar</p>
            <p className="money text-[20px] font-bold">Rp 1.100.000</p>
            <span className="btn btn-primary btn-sm pointer-events-none mt-2 w-full !min-h-8 text-[12px]">Bayar</span>
            <div className="mt-3 grid gap-1.5 text-[10px]">
              <span className="rounded bg-surface px-2 py-1.5 ring-1 ring-line">Kuitansi November</span>
              <span className="rounded bg-surface px-2 py-1.5 ring-1 ring-line">Lapor kerusakan</span>
            </div>
          </div>
        </div>
        <div className="pinned drop-scroll mx-auto max-w-sm" style={{ "--r": "1.2deg" } as React.CSSProperties}>
          <p className="font-serif text-[26px] leading-tight font-semibold">Ada kamar kosong</p>
          <p className="mt-2 text-[15px]">Pasang halaman kosmu di Instagram, WhatsApp, atau Google Maps. Harga, fasilitas, dan jumlah kamar kosong selalu sesuai data. Calon penghuni booking dan membayar DP dari HP.</p>
          <p className="mt-3 text-[15px]">Saat check-in, data booking dan DP terisi sendiri.</p>
          <p className="mt-4 border-t border-dashed border-ink/25 pt-3 text-[13px] text-muted">Contoh alamat: domainmu/kos/melati</p>
        </div>
      </section>

      <section id="fitur" className="scroll-mt-6 pb-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-2xl sm:text-3xl">Satu bulan di kosmu</h2>
          <p className="mt-2 max-w-2xl text-[16px] text-muted">Yang biasanya kamu kerjakan sendiri setiap bulan, dan siapa yang mengerjakannya sekarang.</p>
        </div>
        <ol className="mx-auto mt-8 flex max-w-6xl snap-x snap-mandatory gap-4 overflow-x-auto px-5 pt-3 pb-6 lg:grid lg:grid-cols-6 lg:overflow-visible">
          {month.map(([when, day, title, body], i) => (
            <li key={title} className="cal drop-scroll w-[230px] shrink-0 snap-start lg:w-auto" style={{ "--r": `${i % 2 ? 0.8 : -0.8}deg`, transform: `rotate(${i % 2 ? 0.8 : -0.8}deg)` } as React.CSSProperties}>
              <p className="text-[12px] font-bold tracking-[0.08em] text-late uppercase">{when}</p>
              <p className="font-serif text-[44px] leading-none font-semibold text-ink/85">{day}</p>
              <p className="mt-3 font-bold">{title}</p>
              <p className="mt-1 text-[14px] text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="harga" className="scroll-mt-6 border-y border-line bg-sunk py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-2xl sm:text-3xl">Harga</h2>
          <p className="mt-2 max-w-2xl text-[16px] text-muted">Bayar bulanan, atau bayar 10 bulan untuk pemakaian setahun. Biaya transaksi Midtrans untuk pembayaran penghuni dibayar ke Midtrans, bukan ke kami.</p>
          <div className="mt-8 overflow-x-auto">
            <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-[15px]">
              <thead>
                <tr>
                  <th className="w-[34%] pb-3" />
                  {(Object.keys(PLANS) as Tier[]).map((k) => (
                    <th key={k} className="px-3 pb-3 align-bottom">
                      <span className="block text-lg font-bold">{PLANS[k].name}</span>
                      <span className="money block text-2xl font-extrabold">{PLANS[k].monthly ? rp(PLANS[k].monthly) : "Rp 0"}</span>
                      <span className="block text-[13px] font-normal text-muted">{PLANS[k].monthly ? `per bulan, atau ${rp(yearlyPrice(k))} per tahun` : "selamanya"}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="[&_td]:border-t [&_td]:border-line [&_td]:px-3 [&_td]:py-3 [&_th]:border-t [&_th]:border-line [&_th]:py-3 [&_th]:font-semibold">
                <tr><th>Cocok untuk</th>{(Object.keys(PLANS) as Tier[]).map((k) => <td key={k}>{PLANS[k].blurb}</td>)}</tr>
                <tr><th>Jumlah kamar</th>{(Object.keys(PLANS) as Tier[]).map((k) => <td key={k}>sampai {PLANS[k].maxRooms}</td>)}</tr>
                <tr><th>Akun penjaga</th>{(Object.keys(PLANS) as Tier[]).map((k) => <td key={k}>{PLANS[k].maxStaff || "-"}</td>)}</tr>
                <tr><th>Tagihan, WA, pembayaran online, portal penghuni</th>{(Object.keys(PLANS) as Tier[]).map((k) => <td key={k}><Icon name="check" className="size-5 text-ok" /></td>)}</tr>
                <tr><th>Pemeriksaan harian dan email</th>{(Object.keys(PLANS) as Tier[]).map((k) => <td key={k}>{PLANS[k].features.detector ? <Icon name="check" className="size-5 text-ok" /> : "-"}</td>)}</tr>
                <tr><th>Halaman publik dan booking DP</th>{(Object.keys(PLANS) as Tier[]).map((k) => <td key={k}>{PLANS[k].features.booking ? <Icon name="check" className="size-5 text-ok" /> : "-"}</td>)}</tr>
                <tr><th>Laporan</th>{(Object.keys(PLANS) as Tier[]).map((k) => <td key={k}>{PLANS[k].features.excel ? "Excel dan CSV" : "CSV"}</td>)}</tr>
              </tbody>
            </table>
          </div>
          <Link href={cta.href} className="btn btn-primary mt-8 min-h-12 px-6 text-base">{session?.user ? "Buka dasbor" : `Coba ${TRIAL_DAYS} hari`}</Link>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-16">
        <h2 className="text-2xl sm:text-3xl">Pertanyaan</h2>
        <div className="mt-6 grid gap-3">
          {faq.map(([q, a]) => (
            <details key={q} className="card group p-4 sm:p-5">
              <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-3 font-bold">{q}<span className="text-xl text-muted transition group-open:rotate-45">+</span></summary>
              <p className="mt-2 text-[15px] text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
