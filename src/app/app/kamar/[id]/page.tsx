import Link from "next/link";
import { getPage } from "@/lib/page";
import { own } from "@/lib/server";
import { fmtDate, PERIOD_LABEL, remainOf, rp } from "@/lib/billing";
import { Badge, BackLink, KV, PageHead, Section } from "@/components/ui";
import { ConfirmSubmit, MoneyInput, Submit } from "@/components/client";
import { updateRoom, deleteRoom } from "../../actions";

export default async function KamarDetail({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getPage();
  const { id } = await params;
  const r = own(ctx.rooms.find((x) => x.id === id), ctx.prop);
  const t = ctx.types.find((x) => x.id === r.typeId);
  const c = ctx.activeContractOfRoom(r.id);
  const hist = ctx.contracts.filter((x) => x.roomId === r.id && x.status === "ended").sort((a, b) => ((a.endDate || "") > (b.endDate || "") ? -1 : 1));
  const mts = ctx.meters.filter((m) => m.roomId === r.id).sort((a, b) => (a.date > b.date ? -1 : 1)).slice(0, 6);
  const owe = c ? ctx.invoices.filter((i) => i.tenantId === c.tenantId).reduce((s, i) => s + remainOf(i, ctx.paid), 0) : 0;
  return (
    <>
      <BackLink href="/app/kamar">Kamar</BackLink>
      <PageHead title={`Kamar ${r.number}`} sub={`${t?.name || "Tanpa tipe"}, lantai ${r.floor}`}
        actions={c ? <><Link className="btn" href={`/app/kamar/${r.id}/meteran`}>Catat meteran</Link><Link className="btn" href={`/app/penghuni/${c.tenantId}/keluar`}>Proses keluar</Link></>
          : r.status === "vacant" ? <Link className="btn btn-primary" href={`/app/checkin?room=${r.id}`}>Check-in di kamar ini</Link> : null} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-6">
          <div className="card card-pad">
            <KV rows={[
              ["Harga", `${rp(r.priceOverride || t?.price || 0)} per bulan${r.priceOverride ? " (harga khusus)" : ""}`],
              ["Fasilitas", t?.facilities || "-"],
              ["Status", c ? (c.endDate ? `Terisi, keluar ${fmtDate(c.endDate)}` : "Terisi") : r.status === "maintenance" ? "Sedang diperbaiki" : r.status === "inactive" ? "Tidak disewakan" : "Kosong, siap dihuni"],
            ]} />
          </div>
          {c ? (
            <Section title="Penghuni sekarang">
              <Link href={`/app/penghuni/${c.tenantId}`} className="card row-link">
                <span className="min-w-0 flex-1"><b>{ctx.tenant(c.tenantId)?.name}</b><span className="block text-[13px] text-muted">Sejak {fmtDate(c.start)}, {PERIOD_LABEL[c.period].toLowerCase()} {rp(c.price)}</span></span>
                {owe ? <Badge tone="late">Tunggakan {rp(owe)}</Badge> : <Badge tone="ok">Tidak ada tunggakan</Badge>}
              </Link>
            </Section>
          ) : null}
          {mts.length ? (
            <Section title="Catatan meteran">
              <div className="card divide overflow-hidden">
                {mts.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                    <span><b>{m.kind === "water" ? "Air" : "Listrik"}</b> <span className="text-muted">{fmtDate(m.date)}</span><span className="block text-[13px] text-muted">{m.start} sampai {m.end} ({(m.end - m.start).toLocaleString("id-ID")} {m.kind === "water" ? "m³" : "kWh"})</span></span>
                    <span className="money font-bold">{rp(m.amount)}</span>
                  </div>
                ))}
              </div>
            </Section>
          ) : null}
          {hist.length ? (
            <Section title="Riwayat penghuni">
              <div className="card divide overflow-hidden">
                {hist.map((h) => (
                  <Link key={h.id} href={`/app/penghuni/${h.tenantId}`} className="row-link"><span className="flex-1 font-semibold">{ctx.tenant(h.tenantId)?.name}</span><span className="text-[13px] text-muted">{fmtDate(h.start)} s.d. {fmtDate(h.endDate)}</span></Link>
                ))}
              </div>
            </Section>
          ) : null}
        </div>
        <div className="grid content-start gap-4">
          <form action={updateRoom} className="card card-pad grid gap-4">
            <h2>Ubah kamar</h2>
            <input type="hidden" name="id" value={r.id} />
            <div className="grid grid-cols-2 gap-4">
              <label className="label">Nomor<input name="number" required maxLength={12} defaultValue={r.number} /></label>
              <label className="label">Lantai<input name="floor" type="number" min={0} defaultValue={r.floor} /></label>
            </div>
            <label className="label">Tipe<select name="typeId" defaultValue={r.typeId || ""}>{ctx.types.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label className="label">Harga khusus per bulan<MoneyInput name="priceOverride" defaultValue={r.priceOverride || undefined} /><span className="hint">Kosongkan untuk memakai harga tipe.</span></label>
            <label className="label">Status
              <select name="status" defaultValue={r.status}><option value="vacant">Siap dihuni</option><option value="maintenance">Sedang diperbaiki</option><option value="inactive">Tidak disewakan</option></select>
            </label>
            <div><Submit>Simpan</Submit></div>
          </form>
          {!ctx.contracts.some((x) => x.roomId === r.id) ? (
            <form action={deleteRoom} className="flex justify-end"><input type="hidden" name="id" value={r.id} /><ConfirmSubmit confirm="Tekan lagi untuk menghapus">Hapus kamar</ConfirmSubmit></form>
          ) : null}
        </div>
      </div>
    </>
  );
}
