import Link from "next/link";
import { getPageWith } from "@/lib/page";
import { baseUrl } from "@/lib/messages";
import { DEFAULT_TEMPLATES } from "@/lib/billing";
import { Badge, Icon, PageHead } from "@/components/ui";
import { ConfirmSubmit, CopyButton, MoneyInput, Submit } from "@/components/client";
import { deleteProperty, saveMidtrans, saveTemplates, updateProperty } from "../actions";

export const metadata = { title: "Pengaturan" };

export default async function Pengaturan() {
  const ctx = await getPageWith("owner");
  const p = ctx.prop, st = ctx.settings;
  const base = await baseUrl();
  const webhook = `${base}/api/midtrans/notification`;
  const nav: [string, string][] = [["kos", "Data kos"], ["aturan", "Tagihan dan denda"], ["midtrans", "Pembayaran online"], ["template", "Pesan WhatsApp"], ["data", "Data"]];
  return (
    <>
      <PageHead title="Pengaturan" sub={`Aturan kos berlaku untuk ${p.name}. Pembayaran online dan template pesan berlaku untuk semua kosmu.`} actions={<Link href="/app/mulai" className="btn"><Icon name="plus" className="size-4" /> Tambah kos lain</Link>} />
      <nav className="mb-6 flex gap-2 overflow-x-auto pb-1" aria-label="Bagian pengaturan">
        {nav.map(([k, l]) => <a key={k} href={`#${k}`} className="btn btn-sm shrink-0">{l}</a>)}
      </nav>
      <div className="grid max-w-3xl gap-6">
        <form action={updateProperty} className="grid gap-6">
          <section id="kos" className="card card-pad grid scroll-mt-24 gap-4">
            <h2>Data kos</h2>
            <label className="label">Nama kos<input name="name" required maxLength={80} defaultValue={p.name} /></label>
            <label className="label">Alamat<input name="address" maxLength={300} defaultValue={p.address} /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="label">Jenis kos<select name="gender" defaultValue={p.gender}><option value="campur">Campur</option><option value="putra">Putra</option><option value="putri">Putri</option><option value="pasutri">Pasutri</option></select></label>
              <label className="label">No. WhatsApp pengelola<input name="phone" type="tel" defaultValue={p.phone} /><span className="hint">Ditampilkan di halaman bayar penghuni.</span></label>
            </div>
            <label className="label">Rekening untuk transfer manual<input name="bank" maxLength={200} defaultValue={p.bank} placeholder="Misal: BCA 1234567890 a.n. Nama Pemilik" /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="label">Tarif listrik per kWh<MoneyInput name="elecRate" defaultValue={p.elecRate || undefined} /></label>
              <label className="label">Tarif air per m³<MoneyInput name="waterRate" defaultValue={p.waterRate || undefined} /></label>
            </div>
            <label className="label">Peraturan kos<textarea name="rules" rows={4} maxLength={3000} defaultValue={p.rules} placeholder="Jam malam, tamu menginap, parkir, dan lainnya" /><span className="hint">Ditampilkan di halaman bayar penghuni.</span></label>
          </section>
          <section id="aturan" className="card card-pad grid scroll-mt-24 gap-4">
            <h2>Tagihan dan denda</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="label">Jatuh tempo<select name="dueMode" defaultValue={p.dueMode}><option value="move_in">Ikut tanggal masuk</option><option value="fixed">Tanggal tetap</option></select></label>
              <label className="label">Tanggal tetap<input name="dueDay" type="number" min={1} max={31} defaultValue={p.dueDay} /><span className="hint">Dipakai untuk penghuni baru bila memilih tanggal tetap. Bulan pertama dihitung prorata.</span></label>
              <label className="label">Hari tenggang<input name="graceDays" type="number" min={0} max={60} defaultValue={p.graceDays} /></label>
              <label className="label">Jenis denda<select name="lateType" defaultValue={p.lateType}><option value="none">Tanpa denda</option><option value="flat">Nominal sekali</option><option value="per_day">Nominal per hari</option></select></label>
              <label className="label">Nominal denda<MoneyInput name="lateValue" defaultValue={p.lateValue || undefined} /></label>
              <label className="label">Batas denda per tagihan<MoneyInput name="lateCap" defaultValue={p.lateCap || undefined} /><span className="hint">Kosongkan bila tanpa batas.</span></label>
            </div>
            <label className="flex items-start gap-3 text-[15px]"><input type="checkbox" name="noticeRule" defaultChecked={p.noticeRule} /><span>Potong 50% deposit bila penghuni keluar tanpa pemberitahuan 30 hari</span></label>
          </section>
          <div><Submit>Simpan pengaturan kos</Submit></div>
        </form>

        <section id="midtrans" className="card card-pad grid scroll-mt-24 gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>Pembayaran online (Midtrans)</h2>
            {st.midtransServerKeyEnc ? <Badge tone="ok">Aktif, mode {st.midtransProduction ? "produksi" : "sandbox"}</Badge> : <Badge tone="mute">Belum aktif</Badge>}
          </div>
          <p className="text-[15px] text-muted">Pakai akun Midtrans milikmu. Uang dari penghuni masuk ke akun Midtrans-mu, bukan ke aplikasi ini.</p>
          <ol className="grid list-decimal gap-1.5 pl-5 text-[15px]">
            <li>Daftar dan masuk ke <a className="link" href="https://dashboard.midtrans.com" target="_blank" rel="noopener">dashboard Midtrans</a>.</li>
            <li>Buka Settings, lalu Access Keys. Salin Server Key dan Client Key.</li>
            <li>Buka Settings, lalu Payment, lalu Notification URL. Isi dengan alamat di bawah ini.</li>
          </ol>
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-sunk p-3"><code className="min-w-0 flex-1 text-[13px] break-all">{webhook}</code><CopyButton text={webhook} className="btn btn-sm" /></div>
          <form action={saveMidtrans} className="grid gap-4">
            <label className="label">Server key<input name="serverKey" type="password" autoComplete="off" placeholder={st.midtransServerKeyEnc ? "Tersimpan. Isi hanya bila ingin mengganti." : "SB-Mid-server-xxxx"} /></label>
            <label className="label">Client key<input name="clientKey" defaultValue={st.midtransClientKey || ""} placeholder="SB-Mid-client-xxxx" /></label>
            <label className="flex items-start gap-3 text-[15px]"><input type="checkbox" name="production" defaultChecked={st.midtransProduction} /><span>Mode produksi (uang sungguhan). Biarkan kosong untuk uji coba sandbox.</span></label>
            <div className="flex flex-wrap gap-2"><Submit>Simpan Midtrans</Submit></div>
          </form>
          {st.midtransServerKeyEnc ? <form action={saveMidtrans}><input type="hidden" name="remove" value="1" /><ConfirmSubmit className="btn btn-danger btn-sm" confirm="Tekan lagi untuk menonaktifkan">Nonaktifkan pembayaran online</ConfirmSubmit></form> : null}
        </section>

        <section id="template" className="card card-pad scroll-mt-24">
          <h2>Pesan WhatsApp</h2>
          <p className="mt-1 text-[15px] text-muted">Kata dalam kurung kurawal diganti otomatis: {"{nama} {kamar} {kos} {periode} {total} {sisa} {jatuh_tempo} {hari} {denda} {rekening} {link_bayar}"}. Pesan lunas memakai {"{jumlah} {tanggal} {kuitansi} {link_kuitansi}"}.</p>
          <form action={saveTemplates} className="mt-4 grid gap-4">
            <label className="label">Tagihan baru<textarea name="tagihan" rows={5} defaultValue={ctx.templates.tagihan} /></label>
            <label className="label">Lewat jatuh tempo<textarea name="telat" rows={4} defaultValue={ctx.templates.telat} /></label>
            <label className="label">Pembayaran diterima<textarea name="lunas" rows={3} defaultValue={ctx.templates.lunas} /></label>
            <div className="flex flex-wrap gap-2"><Submit>Simpan template</Submit></div>
          </form>
          {JSON.stringify(ctx.templates) !== JSON.stringify(DEFAULT_TEMPLATES) ? <form action={saveTemplates} className="mt-3"><input type="hidden" name="reset" value="1" /><Submit className="btn btn-sm">Kembalikan teks bawaan</Submit></form> : null}
        </section>

        <section id="data" className="card card-pad grid scroll-mt-24 gap-4">
          <h2>Data</h2>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span><b>Unduh semua data {p.name}</b><span className="hint block">File JSON berisi kamar, penghuni, tagihan, pembayaran, dan pengeluaran.</span></span>
            <a className="btn" href="/api/export?jenis=cadangan"><Icon name="download" className="size-4" /> Unduh</a>
          </div>
          <form action={deleteProperty} className="grid gap-3 rounded-2xl border border-late/25 bg-late-50/50 p-4">
            <b className="text-late">Hapus kos ini</b>
            <p className="text-[15px]">Semua kamar, penghuni, tagihan, dan pembayaran {p.name} akan dihapus permanen dan tidak bisa dikembalikan.</p>
            <label className="label">Ketik nama kos untuk melanjutkan<input name="confirm" required autoComplete="off" placeholder={p.name} /></label>
            <div><ConfirmSubmit confirm="Tekan lagi untuk menghapus permanen">Hapus kos</ConfirmSubmit></div>
          </form>
        </section>
      </div>
    </>
  );
}
