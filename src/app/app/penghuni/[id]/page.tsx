import Link from "next/link";
import { getPage } from "@/lib/page";
import { own } from "@/lib/server";
import { baseUrl, invoiceLabel, invoiceMessage } from "@/lib/messages";
import { depositPaid, fmtDate, invoiceStatus, leftOf, periodLabel, remainOf, rp, total, waLink, type ContractLike, type InvoiceLike } from "@/lib/billing";
import { Badge, BackLink, Empty, KV, PageHead, Section } from "@/components/ui";
import { ConfirmSubmit, CopyButton, Submit } from "@/components/client";
import { applyNoticeRequest, resetPortal, setMoveOut } from "../../actions";

const METHOD: Record<string, string> = { tunai: "Tunai", transfer: "Transfer bank", qris: "QRIS", online: "Online (Midtrans)", deposit: "Potong deposit" };

export default async function PenghuniDetail({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getPage();
  const { id } = await params;
  const t = own(ctx.tenants.find((x) => x.id === id), ctx.prop);
  const c = ctx.activeContractOfTenant(t.id);
  const last = c || ctx.contracts.filter((x) => x.tenantId === t.id).sort((a, b) => (a.start > b.start ? -1 : 1))[0];
  const invs = ctx.invoices.filter((i) => i.tenantId === t.id).sort((a, b) => (a.due > b.due ? -1 : 1));
  const pays = ctx.payments.filter((p) => p.tenantId === t.id).sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : a.no > b.no ? -1 : 1));
  const open = invs.filter((i) => remainOf(i, ctx.paid) > 0).sort((a, b) => (a.due < b.due ? -1 : 1));
  const owe = open.reduce((s, i) => s + remainOf(i, ctx.paid), 0);
  const credit = pays.filter((p) => p.status !== "reversed").reduce((s, p) => s + Math.max(0, leftOf(p)), 0);
  const base = await baseUrl();
  const dep = last ? depositPaid(last as ContractLike, ctx.invoices as InvoiceLike[], ctx.paid) : 0;
  return (
    <>
      <BackLink href="/app/penghuni">Penghuni</BackLink>
      <PageHead title={t.name} sub={c ? `Kamar ${ctx.room(c.roomId)?.number}${c.endDate ? `, rencana keluar ${fmtDate(c.endDate)}` : ""}` : "Sudah keluar"}
        actions={<>
          {(open.length || c) && ctx.can("payment") ? <Link className="btn btn-primary" href={`/app/bayar?tenant=${t.id}`}>Catat bayar</Link> : null}
          {open.length ? <a className="btn btn-wa" target="_blank" rel="noopener" href={waLink(t.phone, invoiceMessage(ctx, open[0], base))}>Tagih via WA</a> : null}
          {ctx.can("checkin") ? <Link className="btn" href={`/app/penghuni/${t.id}/ubah`}>Ubah data</Link> : null}
        </>} />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card card-pad"><p className="text-sm text-muted">Tunggakan</p><p className={`money text-2xl font-bold ${owe ? "text-late" : ""}`}>{rp(owe)}</p></div>
        <div className="card card-pad"><p className="text-sm text-muted">Saldo lebih bayar</p><p className="money text-2xl font-bold">{rp(credit)}</p></div>
        <div className="card card-pad"><p className="text-sm text-muted">Deposit dipegang</p><p className="money text-2xl font-bold">{rp(c ? dep : 0)}</p></div>
      </div>
      {c?.noticeRequest && !c.endDate ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warn/25 bg-warn-50 p-4">
          <span><b>{t.name} mengajukan keluar pada {fmtDate(c.noticeRequest.date)}</b>{c.noticeRequest.note ? <span className="block text-[15px]">“{c.noticeRequest.note}”</span> : null}</span>
          {ctx.can("checkin") ? <div className="flex gap-2">
            <form action={applyNoticeRequest}><input type="hidden" name="id" value={c.id} /><Submit className="btn btn-primary btn-sm">Setujui</Submit></form>
            <form action={applyNoticeRequest}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="reject" value="1" /><Submit className="btn btn-sm">Tolak</Submit></form>
          </div> : null}
        </div>
      ) : null}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-6">
          <Section title="Tagihan" action={c ? <Link className="link text-sm" href={`/app/tagihan/baru?tenant=${t.id}`}>Tagihan lain</Link> : null}>
            {invs.length ? (
              <div className="card divide overflow-hidden">
                {invs.slice(0, 30).map((i) => {
                  const st = invoiceStatus(i, ctx.paid, ctx.today);
                  return (
                    <Link key={i.id} href={`/app/tagihan/${i.id}`} className="row-link">
                      <span className="min-w-0 flex-1"><b>{i.no}</b><span className="block text-[13px] text-muted">{invoiceLabel(i)}</span></span>
                      <span className="text-right"><span className="money block font-semibold">{rp(total(i))}</span><Badge tone={st.tone}>{st.label}</Badge></span>
                    </Link>
                  );
                })}
              </div>
            ) : <Empty>Belum ada tagihan.</Empty>}
          </Section>
          <Section title="Pembayaran">
            {pays.length ? (
              <div className="card divide overflow-hidden">
                {pays.map((p) => (
                  <Link key={p.id} href={`/app/pembayaran/${p.id}`} className="row-link">
                    <span className="min-w-0 flex-1"><b>{p.no}</b><span className="block text-[13px] text-muted">{fmtDate(p.date)}, {METHOD[p.method]}{p.status === "reversed" ? ", dibatalkan" : ""}</span></span>
                    <span className={`money font-semibold ${p.status === "reversed" ? "text-muted line-through" : ""}`}>{rp(p.amount)}</span>
                  </Link>
                ))}
              </div>
            ) : <Empty>Belum ada pembayaran.</Empty>}
          </Section>
        </div>
        <div className="grid content-start gap-6">
          {c ? (
            <div className="card card-pad">
              <h2>Portal penghuni</h2>
              <p className="mt-1 text-[15px] text-muted">Link pribadi untuk {t.name.split(" ")[0]}: lihat dan bayar tagihan, unduh kuitansi, lapor kerusakan, dan ajukan keluar. Tanpa perlu membuat akun.</p>
              <p className="mt-3 rounded-xl bg-sunk px-3 py-2 text-[13px] break-all">{`${base}/p/${t.portalToken}`}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a className="btn btn-wa btn-sm" target="_blank" rel="noopener" href={waLink(t.phone, `Halo ${t.name.split(" ")[0]}, ini link portal penghuni ${ctx.prop.name}. Di sini kamu bisa melihat dan membayar tagihan, mengunduh kuitansi, dan melaporkan kerusakan:\n${base}/p/${t.portalToken}\n\nSimpan link ini dan jangan dibagikan ke orang lain.`)}>Kirim via WA</a>
                <CopyButton text={`${base}/p/${t.portalToken}`} label="Salin link" className="btn btn-sm" />
                {ctx.can("checkin") ? <form action={resetPortal}><input type="hidden" name="id" value={t.id} /><ConfirmSubmit className="btn btn-sm" confirm="Link lama tidak berlaku. Yakin?">Ganti link</ConfirmSubmit></form> : null}
              </div>
            </div>
          ) : null}
          <div className="card card-pad">
            <h2 className="mb-3">Data diri</h2>
            <KV rows={[
              ["No. WhatsApp", t.phone || "-"], ["Email", t.email || "-"], ["Pekerjaan", t.job || "-"], ["Kota asal", t.origin || "-"],
              ["Kontak darurat", [t.emName, t.emPhone].filter(Boolean).join(", ") || "-"], ["Kendaraan", t.plate || "-"],
              ...(t.notes ? [["Catatan", t.notes] as [string, string]] : []),
            ]} />
          </div>
          {last ? (
            <div className="card card-pad">
              <h2 className="mb-3">Kontrak {c ? "aktif" : "terakhir"}</h2>
              <KV rows={[
                ["Kamar", ctx.room(last.roomId)?.number || "-"], ["Mulai", fmtDate(last.start)], ["Periode", `${periodLabel(last.months)}, ${rp(last.price)}`],
                ["Jatuh tempo", `Setiap tanggal ${last.dueDay}`], ["Deposit", `${rp(last.deposit)}${last.depositHeld ? " (sudah dipegang)" : ""}`],
                ...(last.endDate ? [[c ? "Rencana keluar" : "Keluar", fmtDate(last.endDate)] as [string, string]] : []),
                ...(last.checkout ? [["Dikembalikan saat keluar", rp(last.checkout.refund)] as [string, string]] : []),
              ]} />
              {c && ctx.can("checkin") ? (
                <div className="mt-5 grid gap-3 border-t border-line pt-4">
                  <form action={setMoveOut} className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="id" value={c.id} />
                    <label className="label min-w-0 flex-1 basis-40">{c.endDate ? "Ubah rencana keluar" : "Rencana keluar"}<input type="date" name="date" required defaultValue={c.endDate || ""} /></label>
                    <Submit className="btn">Simpan</Submit>
                  </form>
                  {c.endDate ? <form action={setMoveOut}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="cancel" value="1" /><Submit className="btn btn-sm">Batal keluar</Submit></form> : null}
                  <Link className="btn" href={`/app/penghuni/${t.id}/keluar`}>Proses keluar sekarang</Link>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
