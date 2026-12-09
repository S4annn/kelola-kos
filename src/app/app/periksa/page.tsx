import Link from "next/link";
import { getPageWith } from "@/lib/page";
import { fmtDate, todayIn } from "@/lib/billing";
import { Badge, Empty, Icon, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { reviewAlert, runDetectorNow, toggleDigest } from "../actions";

export const metadata = { title: "Pemeriksaan" };
const SEV = { high: { l: "Penting", t: "late" as const }, medium: { l: "Perlu dicek", t: "warn" as const }, low: { l: "Info", t: "mute" as const } };

export default async function Periksa({ searchParams }: { searchParams: Promise<{ lihat?: string }> }) {
  const ctx = await getPageWith("owner");
  const { lihat } = await searchParams;
  const feat = ctx.plan.def.features.detector;
  const open = ctx.alerts.filter((a) => !a.reviewedAt).sort((a, b) => ({ high: 0, medium: 1, low: 2 })[a.severity] - ({ high: 0, medium: 1, low: 2 })[b.severity] || (a.createdAt > b.createdAt ? -1 : 1));
  const done = ctx.alerts.filter((a) => a.reviewedAt).sort((a, b) => (a.reviewedAt! > b.reviewedAt! ? -1 : 1)).slice(0, 30);
  const list = lihat === "selesai" ? done : open;
  const emailOn = ctx.settings.digestEmail;
  return (
    <>
      <PageHead title="Pemeriksaan harian" sub="Setiap pagi aplikasi memeriksa catatan kos dan menandai hal yang tidak biasa, terutama tindakan penjaga yang menyangkut uang."
        actions={feat ? <form action={runDetectorNow}><Submit className="btn" pendingText="Memeriksa">Periksa sekarang</Submit></form> : null} />
      {!feat ? (
        <div className="hero mb-6"><div className="relative z-10">
          <p className="font-bold">Pemeriksaan otomatis ada di paket Juragan ke atas</p>
          <p className="mt-1 max-w-xl text-[15px] text-ink/80">Cocok bila kamu dibantu penjaga: uang tunai yang belum disetor, pembayaran atau tagihan yang dibatalkan, denda yang dihapus, dan pembayaran bertanggal mundur akan ditandai di sini.</p>
          <Link href="/app/langganan" className="btn btn-primary mt-4">Lihat paket</Link>
        </div></div>
      ) : null}
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        {(["high", "medium", "low"] as const).map((k) => (
          <div key={k} className="card card-pad"><p className="text-sm text-muted">{SEV[k].l}</p><p className={`text-2xl font-bold ${k === "high" && open.some((a) => a.severity === "high") ? "text-late" : ""}`}>{open.filter((a) => a.severity === k).length}</p></div>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href="/app/periksa" aria-current={lihat !== "selesai" ? "page" : undefined} className={`btn btn-sm ${lihat !== "selesai" ? "!border-ink !bg-ink !text-white" : ""}`}>Belum dicek ({open.length})</Link>
        <Link href="/app/periksa?lihat=selesai" aria-current={lihat === "selesai" ? "page" : undefined} className={`btn btn-sm ${lihat === "selesai" ? "!border-ink !bg-ink !text-white" : ""}`}>Sudah dicek</Link>
        {open.length > 1 && lihat !== "selesai" ? <form action={reviewAlert} className="ml-auto"><input type="hidden" name="all" value="1" /><Submit className="btn btn-sm">Tandai semua sudah dicek</Submit></form> : null}
      </div>
      {list.length ? (
        <div className="card divide overflow-hidden">
          {list.map((a) => (
            <div key={a.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 px-4 py-4 sm:px-5">
              <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-full ${a.severity === "high" ? "bg-late-50 text-late" : a.severity === "medium" ? "bg-warn-50 text-warn" : "bg-sunk text-muted"}`}><Icon name="shield" className="size-[18px]" /></span>
              <div className="min-w-0 flex-1 basis-60">
                <p className="font-bold">{a.title}</p>
                <p className="text-[15px] text-muted">{a.detail}</p>
                <p className="mt-1 text-[13px] text-muted">Ditemukan {fmtDate(todayIn("Asia/Jakarta", new Date(a.createdAt)))}{a.reviewedAt ? `, dicek ${fmtDate(todayIn("Asia/Jakarta", new Date(a.reviewedAt)))}` : ""}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={SEV[a.severity].t}>{SEV[a.severity].l}</Badge>
                {a.href ? <Link className="btn btn-sm" href={a.href}>Lihat</Link> : null}
                <form action={reviewAlert}><input type="hidden" name="id" value={a.id} />{a.reviewedAt ? <input type="hidden" name="undo" value="1" /> : null}<Submit className="btn btn-sm">{a.reviewedAt ? "Buka lagi" : "Sudah dicek"}</Submit></form>
              </div>
            </div>
          ))}
        </div>
      ) : <Empty>{lihat === "selesai" ? "Belum ada yang ditandai sudah dicek." : feat ? "Tidak ada yang janggal. Pemeriksaan berikutnya berjalan otomatis besok pagi." : "Belum ada temuan."}</Empty>}
      <div className="card card-pad mt-6 flex flex-wrap items-center justify-between gap-3">
        <span><b>Ringkasan pagi lewat email</b><span className="hint block">Temuan baru dikirim ke {ctx.user.email} setiap pagi.{process.env.RESEND_API_KEY ? "" : " Pengiriman email belum dikonfigurasi pengelola aplikasi."}</span></span>
        <form action={toggleDigest}><input type="hidden" name="on" value={emailOn ? "0" : "1"} /><Submit className="btn">{emailOn ? "Matikan email" : "Nyalakan email"}</Submit></form>
      </div>
      <details className="card card-pad mt-4">
        <summary className="min-h-8 font-bold">Apa saja yang diperiksa</summary>
        <ul className="mt-3 grid list-disc gap-1.5 pl-5 text-[15px] text-muted">
          <li>Uang tunai yang dicatat penjaga tetapi belum disetor lebih dari 3 hari, dan setoran yang kurang.</li>
          <li>Pembayaran atau tagihan yang dibatalkan penjaga, denda yang dihapus, dan potongan harga.</li>
          <li>Harga sewa yang dicatat lebih dari 10% di bawah harga kamar.</li>
          <li>Pembayaran yang tanggalnya mundur lebih dari 3 hari, atau dicatat antara pukul 22.00 dan 05.00.</li>
          <li>Pengeluaran Rp 1.000.000 ke atas oleh penjaga, dan pengeluaran yang dihapus.</li>
          <li>Kamar berstatus perbaikan lebih dari 14 hari (bisa jadi dihuni tanpa dicatat).</li>
          <li>Tunggakan lebih dari 30 hari dan pengajuan keluar dari portal penghuni.</li>
        </ul>
      </details>
    </>
  );
}
