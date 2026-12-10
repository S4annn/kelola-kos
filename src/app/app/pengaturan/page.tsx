import Link from "next/link";
import { getPageWith } from "@/lib/page";
import { baseUrl } from "@/lib/messages";
import { DEFAULT_TEMPLATES } from "@/lib/billing";
import { Badge, Icon, PageHead } from "@/components/ui";
import { ConfirmSubmit, CopyButton, MoneyInput, Submit } from "@/components/client";
import { deleteProperty, runWaNow, saveMidtrans, saveTemplates, saveWa, testWa, updateProperty } from "../actions";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { waLogs } from "@/db/schema";
import { DEFAULT_STAGES, STAGE_OPTIONS, gowaConf, gowaStatus, stageLabel } from "@/lib/whatsapp";
import { fmtDate } from "@/lib/billing";

export const metadata = { title: "Pengaturan" };

export default async function Pengaturan() {
  const ctx = await getPageWith("owner");
  const p = ctx.prop, st = ctx.settings;
  const base = await baseUrl();
  const webhook = `${base}/api/midtrans/notification`;
  const nav: [string, string][] = [["kos", "Data kos"], ["aturan", "Tagihan dan denda"], ["midtrans", "Pembayaran online"], ["whatsapp", "WhatsApp otomatis"], ["template", "Pesan WhatsApp"], ["data", "Data"]];
  const conf = gowaConf(st);
  const waState = conf ? await gowaStatus(conf, 5000) : null;
  const stages = new Set(st.waStages?.length ? st.waStages : DEFAULT_STAGES);
  const waFeature = ctx.plan.def.features.waAuto;
  const logs = await db.select().from(waLogs).where(eq(waLogs.propertyId, p.id)).orderBy(desc(waLogs.at)).limit(8);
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

        <section id="whatsapp" className="card card-pad grid scroll-mt-24 gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>WhatsApp otomatis</h2>
            {!conf ? <Badge tone="mute">Belum disambungkan</Badge>
              : !waState?.ok ? <Badge tone="late">Server tidak terhubung</Badge>
              : !waState.loggedIn ? <Badge tone="warn">Belum scan QR</Badge>
              : st.waAuto ? <Badge tone="ok">Aktif</Badge> : <Badge tone="mute">Tersambung, otomatis mati</Badge>}
          </div>
          <p className="text-[15px] text-muted">Kirim pengingat tagihan ke WhatsApp penghuni secara otomatis setiap pagi sekitar jam 08.00, lewat server <a className="link" href="https://github.com/aldinokemal/go-whatsapp-web-multidevice" target="_blank" rel="noopener">GOWA</a> di VPS milikmu. Berlaku untuk semua kosmu.</p>
          {!waFeature ? <p className="rounded-xl bg-warn-50 p-3 text-[15px] text-warn">Tersedia di paket Juragan ke atas. <Link className="link" href="/app/langganan">Lihat paket</Link></p> : null}
          {conf && waState && !waState.ok ? <p role="alert" className="rounded-xl bg-late-50 p-3 text-[15px] text-late">{waState.error}</p> : null}
          {waState?.ok && waState.loggedIn && waState.jid ? <p className="text-[14px] text-muted">Mengirim dari nomor <b className="text-ink">+{waState.jid.split(/[@:]/)[0]}</b></p> : null}
          <details className="rounded-xl bg-sunk/60 p-3 text-[15px]" open={!conf}>
            <summary className="font-semibold">Cara menyiapkan (sekali saja)</summary>
            <ol className="mt-2 grid list-decimal gap-1.5 pl-5 text-muted">
              <li>Siapkan <b className="text-ink">nomor WhatsApp khusus kos</b>, jangan nomor pribadi. GOWA bukan API resmi WhatsApp, jadi nomor bisa dibatasi bila mengirim terlalu banyak.</li>
              <li>Jalankan GOWA di VPS dengan file <code>deploy/gowa</code> dari repo ini (ada docker-compose, password, dan HTTPS otomatis).</li>
              <li>Buka alamat server GOWA di browser, masuk dengan username dan password tadi, lalu scan QR dengan WhatsApp nomor kos.</li>
              <li>Isi alamat, username, dan password di bawah, simpan, lalu tekan Tes kirim.</li>
            </ol>
          </details>
          <form action={saveWa} className="grid gap-4">
            <label className="label">Alamat server GOWA<input name="url" defaultValue={st.gowaUrl || ""} placeholder="https://wa.domainmu.com" inputMode="url" autoComplete="off" /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="label">Username<input name="user" defaultValue={st.gowaUser || ""} autoComplete="off" /></label>
              <label className="label">Password<input name="pass" type="password" autoComplete="new-password" placeholder={st.gowaPassEnc ? "Tersimpan. Isi hanya bila ingin mengganti." : ""} /></label>
            </div>
            <label className="label">ID perangkat <span className="hint">Kosongkan bila GOWA hanya punya satu nomor.</span><input name="device" defaultValue={st.gowaDevice || ""} autoComplete="off" /></label>
            <fieldset className="fieldset">
              <legend className="legend">Kirim pengingat pada</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {STAGE_OPTIONS.map((o) => <label key={o.v} className="flex items-center gap-3 text-[15px]"><input type="checkbox" name="stage" value={o.v} defaultChecked={stages.has(o.v)} />{o.label}</label>)}
              </div>
              <p className="hint">Sebelum jatuh tempo memakai template Pengingat, setelah jatuh tempo memakai template Lewat jatuh tempo. Satu tagihan hanya menerima satu pesan per jadwal, dan pesan berhenti begitu tagihan lunas.</p>
            </fieldset>
            <label className="flex items-start gap-3 text-[15px]"><input type="checkbox" name="auto" value="1" defaultChecked={st.waAuto} /><span><b>Aktifkan pengiriman otomatis</b><span className="hint block">Pesan dikirim dengan jeda beberapa detik antarpenghuni, maksimal 120 pesan per hari.</span></span></label>
            <div className="flex flex-wrap gap-2"><Submit>Simpan</Submit></div>
          </form>
          {conf ? (
            <div className="grid gap-3 border-t border-line pt-4">
              <form action={testWa} className="flex flex-wrap items-end gap-2">
                <label className="label min-w-0 flex-1">Tes kirim ke nomor<input name="phone" type="tel" inputMode="tel" defaultValue={p.phone} placeholder="08xxxxxxxxxx" /></label>
                <Submit className="btn" pendingText="Mengirim">Tes kirim</Submit>
              </form>
              <div className="flex flex-wrap gap-2">
                {st.waAuto ? <form action={runWaNow}><Submit className="btn btn-sm" pendingText="Mengirim pengingat">Kirim pengingat hari ini sekarang</Submit></form> : null}
                <form action={saveWa}><input type="hidden" name="remove" value="1" /><ConfirmSubmit className="btn btn-danger btn-sm" confirm="Tekan lagi untuk memutus">Putuskan</ConfirmSubmit></form>
              </div>
            </div>
          ) : null}
          {logs.length ? (
            <div className="border-t border-line pt-4">
              <p className="mb-2 font-semibold">Kiriman terakhir di {p.name}</p>
              <ul className="divide text-[14px]">
                {logs.map((l) => {
                  const inv = ctx.invoices.find((i) => i.id === l.invoiceId);
                  return (
                    <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span><b>{ctx.tenant(l.tenantId)?.name || "Penghuni"}</b> <span className="text-muted">{inv?.no} · {stageLabel(l.stage)} · {fmtDate(l.at.slice(0, 10))}</span>{l.error ? <span className="block text-[13px] text-muted">{l.error}</span> : null}</span>
                      <Badge tone={l.status === "sent" ? "ok" : l.status === "failed" ? "late" : "mute"}>{l.status === "sent" ? "Terkirim" : l.status === "failed" ? "Gagal" : "Dilewati"}</Badge>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </section>

        <section id="template" className="card card-pad scroll-mt-24">
          <h2>Pesan WhatsApp</h2>
          <p className="mt-1 text-[15px] text-muted">Kata dalam kurung kurawal diganti otomatis: {"{nama} {kamar} {kos} {periode} {total} {sisa} {jatuh_tempo} {kapan} {hari} {denda} {rekening} {link_bayar}"}. Pesan lunas memakai {"{jumlah} {tanggal} {kuitansi} {link_kuitansi}"}.</p>
          <form action={saveTemplates} className="mt-4 grid gap-4">
            <label className="label">Tagihan baru<textarea name="tagihan" rows={5} defaultValue={ctx.templates.tagihan} /></label>
            <label className="label">Pengingat sebelum jatuh tempo<textarea name="pengingat" rows={4} defaultValue={ctx.templates.pengingat} /></label>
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
