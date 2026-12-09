import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { contracts, invoices, notices, payments, properties, rooms, tenants, tickets } from "@/db/schema";
import { fmtDate, invoiceStatus, paidMap, remainOf, rp, todayIn, waLink, addDays, type PaymentLike } from "@/lib/billing";
import { invoiceLabel } from "@/lib/messages";
import { today } from "@/lib/server";
import { Badge, Empty, Icon } from "@/components/ui";
import { Submit } from "@/components/client";
import { tenantMoveOut, tenantReport } from "../../actions";

export const metadata = { title: "Portal penghuni", robots: { index: false } };
const TST: Record<string, string> = { new: "Baru dilaporkan", work: "Sedang dikerjakan", wait: "Menunggu barang", done: "Selesai", rejected: "Ditolak" };
const MSG: Record<string, string> = { laporan: "Laporan kerusakan terkirim ke pengelola.", keluar: "Pengajuan keluar terkirim. Pengelola akan mengonfirmasi.", batas: "Sudah 5 laporan hari ini. Hubungi pengelola lewat WhatsApp untuk laporan berikutnya.", "gagal-keluar": "Tanggal keluar tidak valid." };

export default async function Portal({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ ok?: string; gagal?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const [tn] = await db.select().from(tenants).where(eq(tenants.portalToken, token));
  if (!tn) notFound();
  const [prop] = await db.select().from(properties).where(eq(properties.id, tn.propertyId));
  const [c] = await db.select().from(contracts).where(and(eq(contracts.tenantId, tn.id), eq(contracts.status, "active")));
  const [rm] = c ? await db.select().from(rooms).where(eq(rooms.id, c.roomId)) : [];
  const invs = (await db.select().from(invoices).where(eq(invoices.tenantId, tn.id))).filter((i) => i.status !== "void");
  const pays = (await db.select().from(payments).where(eq(payments.tenantId, tn.id))).filter((p) => p.status !== "reversed");
  const paid = paidMap(pays as PaymentLike[]);
  const t = today();
  const open = invs.filter((i) => remainOf(i, paid) > 0).sort((a, b) => (a.due < b.due ? -1 : 1));
  const owe = open.reduce((s, i) => s + remainOf(i, paid), 0);
  const tix = (await db.select().from(tickets).where(eq(tickets.tenantId, tn.id))).sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1)).slice(0, 10);
  const news = (await db.select().from(notices).where(eq(notices.propertyId, prop.id))).sort((a, b) => (a.date > b.date ? -1 : 1)).slice(0, 5);
  const msg = sp.ok ? MSG[sp.ok] : sp.gagal ? MSG[sp.gagal === "keluar" ? "gagal-keluar" : sp.gagal] || "Ada yang belum terisi dengan benar." : null;
  return (
    <div className="mx-auto max-w-lg px-4 py-6">
      <div className="hero">
        <div className="relative z-10">
          <p className="text-sm font-semibold text-brand-600">{prop.name}</p>
          <h1 className="mt-1 text-2xl">Halo, {tn.name.split(" ")[0]}</h1>
          <p className="text-[15px] text-ink/75">{c ? `Kamar ${rm?.number}, jatuh tempo setiap tanggal ${c.dueDay}` : "Kontrak sewa sudah berakhir"}</p>
          <p className="mt-4 text-sm font-semibold text-ink/70">Yang perlu dibayar</p>
          <p className={`money text-[34px] leading-tight font-extrabold ${owe ? "" : "text-ok"}`}>{owe ? rp(owe) : "Tidak ada"}</p>
        </div>
      </div>
      {msg ? <p role="status" className={`mt-4 rounded-xl p-3 text-[15px] font-semibold ${sp.ok ? "bg-ok-50 text-ok" : "bg-late-50 text-late"}`}>{msg}</p> : null}

      <section className="mt-6">
        <h2 className="mb-3">Tagihan</h2>
        {open.length ? (
          <div className="card divide overflow-hidden">
            {open.map((i) => {
              const st = invoiceStatus(i, paid, t);
              return (
                <div key={i.id} className="flex items-center gap-3 px-4 py-3.5">
                  <span className="min-w-0 flex-1"><b>{invoiceLabel(i)}</b><span className="block text-[13px] text-muted">{i.no}</span><Badge tone={st.tone}>{st.label}</Badge></span>
                  <span className="text-right"><span className="money block font-bold">{rp(remainOf(i, paid))}</span><a href={`/bayar/${i.payToken}`} className="btn btn-primary btn-sm mt-1">Bayar</a></span>
                </div>
              );
            })}
          </div>
        ) : <Empty>Semua tagihan sudah lunas. Terima kasih.</Empty>}
      </section>

      <section className="mt-6">
        <h2 className="mb-3">Riwayat pembayaran</h2>
        {pays.length ? (
          <div className="card divide overflow-hidden">
            {pays.sort((a, b) => (a.date > b.date ? -1 : 1)).slice(0, 12).map((p) => (
              <a key={p.id} href={`/k/${p.receiptCode}`} className="row-link"><span className="flex-1"><b>{p.no}</b><span className="block text-[13px] text-muted">{fmtDate(p.date)}</span></span><span className="money font-semibold">{rp(p.amount)}</span><Icon name="receipt" className="size-4 text-muted" /></a>
            ))}
          </div>
        ) : <Empty>Belum ada pembayaran.</Empty>}
      </section>

      {c ? (
        <section id="perbaikan" className="mt-6 scroll-mt-4">
          <h2 className="mb-3">Lapor kerusakan</h2>
          <form action={tenantReport} className="card card-pad grid gap-3">
            <input type="hidden" name="token" value={token} />
            <label className="label">Apa yang rusak?<input name="title" required maxLength={120} placeholder="Misal: Lampu kamar mati" /></label>
            <label className="label">Detail<textarea name="description" rows={3} maxLength={1000} /></label>
            <label className="flex items-start gap-3 text-[15px]"><input type="checkbox" name="urgency" value="high" /><span>Mendesak (misalnya air bocor atau listrik korslet)</span></label>
            <div><Submit>Kirim laporan</Submit></div>
          </form>
          {tix.length ? (
            <div className="card divide mt-3 overflow-hidden">
              {tix.map((x) => <div key={x.id} className="flex items-center justify-between gap-3 px-4 py-3"><span><b>{x.title}</b><span className="block text-[13px] text-muted">{fmtDate(x.createdAt)}</span></span><Badge tone={x.status === "done" ? "ok" : x.status === "rejected" ? "mute" : "warn"}>{TST[x.status]}</Badge></div>)}
            </div>
          ) : null}
        </section>
      ) : null}

      {news.length ? (
        <section className="mt-6">
          <h2 className="mb-3">Pengumuman</h2>
          <div className="grid gap-3">{news.map((n) => <div key={n.id} className="card card-pad"><b>{n.title}</b> <span className="text-[13px] text-muted">{fmtDate(n.date)}</span><p className="mt-1 text-[15px] whitespace-pre-line">{n.body}</p></div>)}</div>
        </section>
      ) : null}

      {c ? (
        <section className="mt-6">
          <h2 className="mb-3">Rencana keluar</h2>
          {c.endDate ? <p className="card card-pad text-[15px]">Rencana keluar kamu: <b>{fmtDate(c.endDate)}</b>. Tagihan setelah tanggal itu tidak dibuat.</p>
            : c.noticeRequest ? <p className="card card-pad text-[15px]">Pengajuan keluar tanggal <b>{fmtDate(c.noticeRequest.date)}</b> sudah dikirim dan menunggu konfirmasi pengelola.</p>
            : (
              <form action={tenantMoveOut} className="card card-pad grid gap-3">
                <input type="hidden" name="token" value={token} />
                <p className="text-[15px] text-muted">{prop.noticeRule ? "Ajukan paling lambat 30 hari sebelum keluar supaya deposit tidak dipotong." : "Beri tahu pengelola tanggal kamu berencana keluar."}</p>
                <label className="label">Tanggal keluar<input type="date" name="date" required min={t} defaultValue={addDays(t, 30)} /></label>
                <label className="label">Catatan<input name="note" maxLength={300} /></label>
                <div><Submit className="btn">Ajukan keluar</Submit></div>
              </form>
            )}
        </section>
      ) : null}

      <section className="mt-6 grid gap-3">
        {prop.phone ? <a className="btn btn-wa" target="_blank" rel="noopener" href={waLink(prop.phone, `Halo, saya ${tn.name} kamar ${rm?.number || ""}. `)}><Icon name="wa" className="size-4" /> Hubungi pengelola</a> : null}
        {prop.rules ? <details className="card p-4"><summary className="min-h-8 font-semibold">Peraturan kos</summary><p className="mt-2 text-[15px] whitespace-pre-line text-muted">{prop.rules}</p></details> : null}
        <p className="text-center text-[13px] text-muted">Link ini khusus untukmu. Jangan dibagikan. Terakhir diperbarui {fmtDate(todayIn("Asia/Jakarta"))}.</p>
      </section>
    </div>
  );
}
