import Link from "next/link";
import { getPage } from "@/lib/page";
import { baseUrl, invoiceLabel, invoiceMessage } from "@/lib/messages";
import { BLN, diffDays, fmtDate, invoiceStatus, parts, remainOf, rp, waLink, ym, mk } from "@/lib/billing";
import { Badge, Empty, Icon, Money, Section, Stat } from "@/components/ui";
import { KosBuilding } from "@/components/building";
import { buildingRooms } from "@/lib/rooms";

export default async function Beranda() {
  const ctx = await getPage();
  const { prop, today: t } = ctx;
  const base = await baseUrl();
  const rooms = ctx.rooms.filter((r) => r.status !== "inactive");
  const hari = new Date(t + "T12:00:00Z").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  if (!rooms.length) {
    return (
      <>
        <h1>{prop.name}</h1>
        <p className="mt-1 mb-6 text-muted">{hari}</p>
        <div className="grid gap-4 sm:grid-cols-3">
          {[["1", "Buat tipe kamar", "Harga dan fasilitas tiap jenis kamar.", "/app/kamar/tipe", ctx.types.length > 0],
            ["2", "Tambah kamar", "Nomor kamar sekaligus per lantai.", "/app/kamar/tambah", false],
            ["3", "Check-in penghuni", "Tagihan pertama langsung dibuat.", "/app/checkin", false]].map(([no, title, body, href, done]) => (
            <Link key={String(no)} href={String(href)} className="card card-pad block transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
              <span className={`grid size-9 place-items-center rounded-full text-sm font-bold ${done ? "bg-ok-50 text-ok" : "bg-brand-50 text-brand"}`}>{done ? "✓" : String(no)}</span>
              <p className="mt-3 font-bold">{String(title)}</p>
              <p className="text-[15px] text-muted">{String(body)}</p>
            </Link>
          ))}
        </div>
      </>
    );
  }
  const occ = rooms.filter((r) => ctx.activeContractOfRoom(r.id)).length;
  const open = ctx.invoices.filter((i) => remainOf(i, ctx.paid) > 0);
  const unpaid = open.reduce((s, i) => s + remainOf(i, ctx.paid), 0);
  const lateTenants = new Set(open.filter((i) => i.due < t).map((i) => i.tenantId)).size;
  const cashOf = (m: string) => ctx.payments.filter((p) => p.status !== "reversed" && p.method !== "deposit" && ym(p.date) === m).reduce((s, p) => s + p.amount, 0);
  const expOf = (m: string) => ctx.expenses.filter((e) => ym(e.date) === m).reduce((s, e) => s + e.amount, 0);
  const [Y, M] = parts(t);
  const months = Array.from({ length: 6 }, (_, k) => ym(mk(Y, M - 5 + k, 1)));
  const series = months.map((m) => ({ m, cash: cashOf(m), exp: expOf(m) }));
  const max = Math.max(1, ...series.map((x) => Math.max(x.cash, x.exp)));
  const openTickets = ctx.tickets.filter((x) => x.status !== "done" && x.status !== "rejected");
  const soon = open.filter((i) => diffDays(t, i.due) <= 7).sort((a, b) => (a.due < b.due ? -1 : 1));
  const leaving = ctx.contracts.filter((c) => c.status === "active" && c.endDate && diffDays(t, c.endDate) <= 30);
  const fin = ctx.can("finance");
  const openAlerts = ctx.role === "owner" ? ctx.alerts.filter((a) => !a.reviewedAt) : [];
  const highAlerts = openAlerts.filter((a) => a.severity === "high").length;
  const newBookings = ctx.bookings.filter((b) => b.status === "new").length;
  const notices = ctx.contracts.filter((c) => c.status === "active" && c.noticeRequest && !c.endDate);
  const vacant = rooms.filter((r) => r.status === "vacant" && !ctx.activeContractOfRoom(r.id)).length;

  const inMonth = cashOf(ym(t)), outMonth = expOf(ym(t));
  return (
    <>
      <div className="hero">
        <div className="relative z-10 grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div>
            <p className="text-sm font-semibold text-brand">{hari}</p>
            <h1 className="mt-1">{prop.name}</h1>
            <p className="mt-4 text-sm font-semibold text-muted">Belum dibayar</p>
            <p className={`money text-[36px] leading-none font-bold sm:text-[46px] ${unpaid ? "text-late" : "text-ok"}`}>{unpaid ? rp(unpaid) : "Lunas semua"}</p>
            <p className="mt-2 text-[15px] text-muted">{lateTenants ? `${lateTenants} penghuni lewat jatuh tempo` : unpaid ? "Belum ada yang lewat jatuh tempo" : "Tidak ada tagihan terbuka"}</p>
            {fin ? (
              <dl className="mt-5 grid max-w-md grid-cols-3 gap-2 text-[13px]">
                <div className="rounded-2xl bg-surface/75 p-3 ring-1 ring-edge"><dt className="text-muted">Masuk {BLN[M - 1]}</dt><dd className="money mt-0.5 text-[15px] font-bold text-brand sm:text-base">{rp(inMonth)}</dd></div>
                <div className="rounded-2xl bg-surface/75 p-3 ring-1 ring-edge"><dt className="text-muted">Keluar</dt><dd className="money mt-0.5 text-[15px] font-bold text-late sm:text-base">{rp(outMonth)}</dd></div>
                <div className="rounded-2xl bg-surface/75 p-3 ring-1 ring-edge"><dt className="text-muted">Selisih</dt><dd className={`money mt-0.5 text-[15px] font-bold sm:text-base ${inMonth - outMonth < 0 ? "text-late" : ""}`}>{rp(inMonth - outMonth)}</dd></div>
              </dl>
            ) : null}
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/app/tagihan/pengingat" className="btn btn-wa"><Icon name="wa" className="size-4" /> Kirim pengingat</Link>
              {ctx.can("payment") ? <Link href="/app/bayar" className="btn">Catat pembayaran</Link> : null}
            </div>
          </div>
          {rooms.length ? (
            <div>
              <KosBuilding rooms={buildingRooms(ctx)} className="mx-auto max-w-[460px]" />
              <p className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[13px] text-muted">
                <span className="inline-flex items-center gap-1.5"><i className="swatch door-isi" />Terisi {occ}</span>
                <span className="inline-flex items-center gap-1.5"><i className="swatch door-kosong" />Kosong {vacant}</span>
                {lateTenants ? <span className="inline-flex items-center gap-1.5"><i className="swatch door-telat" />Telat</span> : null}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      {openAlerts.length || newBookings || notices.length ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {openAlerts.length ? (
            <Link href="/app/periksa" className={`card card-pad flex items-center gap-3 transition hover:-translate-y-0.5 ${highAlerts ? "ring-2 ring-late/40" : ""}`}>
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${highAlerts ? "bg-late-50 text-late" : "bg-warn-50 text-warn"}`}><Icon name="shield" className="size-5" /></span>
              <span><b>{openAlerts.length} hal perlu dicek</b><span className="block text-[13px] text-muted">{highAlerts ? `${highAlerts} prioritas tinggi` : "Hasil pemeriksaan harian"}</span></span>
            </Link>
          ) : null}
          {newBookings ? (
            <Link href="/app/booking" className="card card-pad flex items-center gap-3 transition hover:-translate-y-0.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ok-50 text-ok"><Icon name="calendar" className="size-5" /></span>
              <span><b>{newBookings} booking baru</b><span className="block text-[13px] text-muted">Dari halaman publik kos</span></span>
            </Link>
          ) : null}
          {notices.map((c) => (
            <Link key={c.id} href={`/app/penghuni/${c.tenantId}`} className="card card-pad flex items-center gap-3 transition hover:-translate-y-0.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-warn-50 text-warn"><Icon name="door" className="size-5" /></span>
              <span><b>{ctx.tenant(c.tenantId)?.name} ingin keluar</b><span className="block text-[13px] text-muted">Tanggal {fmtDate(c.noticeRequest!.date)}, perlu dikonfirmasi</span></span>
            </Link>
          ))}
        </div>
      ) : null}

      <div className="mt-5 grid grid-cols-2 gap-3 sm:max-w-xl">
        <Stat label="Kamar terisi" value={`${occ} / ${rooms.length}`} note={`${Math.round((occ / rooms.length) * 100)}% terisi, ${vacant} siap dihuni`} />
        <Stat label="Perbaikan terbuka" value={String(openTickets.length)} note={openTickets.some((x) => x.urgency === "high") ? "ada yang mendesak" : "tidak ada yang mendesak"} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Section title="Perlu ditagih" action={<Link className="link text-sm" href="/app/tagihan">Semua tagihan</Link>}>
          {soon.length ? (
            <div className="card divide overflow-hidden">
              {soon.slice(0, 8).map((i) => {
                const st = invoiceStatus(i, ctx.paid, t);
                const tn = ctx.tenant(i.tenantId);
                return (
                  <div key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5">
                    <Link href={`/app/tagihan/${i.id}`} className="min-w-0 flex-1 basis-48">
                      <p className="font-bold">{tn?.name}</p>
                      <p className="text-[13px] text-muted">Kamar {ctx.room(i.roomId)?.number}, {invoiceLabel(i)}</p>
                    </Link>
                    <div className="text-right">
                      <Money n={remainOf(i, ctx.paid)} className="font-bold" />
                      <div><Badge tone={st.tone}>{st.label}</Badge></div>
                    </div>
                    <div className="flex gap-2">
                      <a className="btn btn-wa btn-sm" href={waLink(tn?.phone, invoiceMessage(ctx, i, base))} target="_blank" rel="noopener">Tagih</a>
                      {ctx.can("payment") ? <Link className="btn btn-sm" href={`/app/bayar?tenant=${i.tenantId}&inv=${i.id}`}>Catat bayar</Link> : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : <Empty>Tidak ada tagihan yang jatuh tempo dalam 7 hari ke depan.</Empty>}
        </Section>

        <Section title={fin ? "Uang masuk 6 bulan" : "Jadwal keluar"}>
          {fin ? <div className="card card-pad">
            <div className="flex items-end gap-2 sm:gap-3" style={{ height: 160 }} role="img" aria-label={`Uang masuk dan pengeluaran 6 bulan terakhir. ${series.map((x) => `${BLN[parts(x.m + "-01")[1] - 1]}: masuk ${rp(x.cash)}, keluar ${rp(x.exp)}`).join("; ")}`}>
              {series.map((x) => (
                <div key={x.m} className="flex h-full flex-1 flex-col justify-end">
                  <div className="flex h-full items-end justify-center gap-1">
                    <div className="w-1/2 max-w-5 rounded-t-md bg-brand" style={{ height: `${(x.cash / max) * 100}%` }} />
                    <div className="w-1/2 max-w-5 rounded-t-md bg-late/70" style={{ height: `${(x.exp / max) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-2 sm:gap-3">{series.map((x) => <span key={x.m} className="flex-1 text-center text-[12px] font-semibold text-muted">{BLN[parts(x.m + "-01")[1] - 1]}</span>)}</div>
            <div className="mt-3 flex flex-wrap gap-4 text-[13px] text-muted">
              <span className="inline-flex items-center gap-1.5"><i className="size-3 rounded-sm bg-brand" /> Uang masuk</span>
              <span className="inline-flex items-center gap-1.5"><i className="size-3 rounded-sm bg-late/70" /> Pengeluaran</span>
            </div>
          </div> : null}
          {leaving.length ? (
            <div className={fin ? "mt-6" : ""}>
              <h2 className="mb-3">Akan keluar dalam 30 hari</h2>
              <div className="card divide overflow-hidden">
                {leaving.map((c) => (
                  <Link key={c.id} href={`/app/penghuni/${c.tenantId}`} className="row-link">
                    <span className="min-w-0 flex-1"><b>{ctx.tenant(c.tenantId)?.name}</b><span className="block text-[13px] text-muted">Kamar {ctx.room(c.roomId)?.number}, {fmtDate(c.endDate)}</span></span>
                    <Badge tone="warn">{diffDays(t, c.endDate!)} hari lagi</Badge>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </Section>
      </div>
    </>
  );
}
