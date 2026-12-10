import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { contracts, properties, roomTypes, rooms } from "@/db/schema";
import { addDays, rp, waLink } from "@/lib/billing";
import { today, getSettings } from "@/lib/server";
import { effectivePlan } from "@/lib/plans";
import { Badge, Icon } from "@/components/ui";
import { KosBuilding } from "@/components/building";
import { Submit } from "@/components/client";
import { createBooking } from "../../actions";

async function load(slug: string) {
  const [p] = await db.select().from(properties).where(eq(properties.slug, slug));
  if (!p || !p.isPublic) return null;
  if (!effectivePlan(await getSettings(p.ownerId), today()).def.features.booking) return null;
  return p;
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await load((await params).slug);
  return p ? { title: p.name, description: p.description.slice(0, 160) || `Kamar kos di ${p.address}` } : { title: "Kos tidak ditemukan" };
}
const GENDER: Record<string, string> = { putra: "Kos putra", putri: "Kos putri", campur: "Kos campur", pasutri: "Kos pasutri" };
const ERR: Record<string, string> = { data: "Isi nama, nomor WhatsApp, dan tanggal masuk yang benar.", batas: "Kamu sudah mengirim beberapa booking hari ini. Pengelola akan menghubungimu.", tutup: "Booking online sedang tidak tersedia." };

export default async function KosPublik({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ gagal?: string }> }) {
  const { slug } = await params;
  const { gagal } = await searchParams;
  const p = await load(slug);
  if (!p) notFound();
  const types = await db.select().from(roomTypes).where(eq(roomTypes.propertyId, p.id));
  const rs = await db.select().from(rooms).where(eq(rooms.propertyId, p.id));
  const busy = new Set((await db.select({ r: contracts.roomId }).from(contracts).where(and(eq(contracts.propertyId, p.id), eq(contracts.status, "active")))).map((x) => x.r));
  const free = (typeId: string) => rs.filter((r) => r.typeId === typeId && r.status === "vacant" && !busy.has(r.id)).length;
  const totalFree = types.reduce((s, t) => s + free(t.id), 0);
  const t = today();
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
      <section className="hero">
        <div className="relative z-10 grid items-center gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div>
            <div className="flex flex-wrap gap-2"><Badge tone="mute">{GENDER[p.gender] || "Kos"}</Badge><Badge tone={totalFree ? "ok" : "late"}>{totalFree ? `${totalFree} kamar kosong` : "Kamar penuh"}</Badge></div>
            <h1 className="mt-3 text-[30px] sm:text-[42px]">{p.name}</h1>
            {p.address ? <p className="mt-1 text-[17px] text-ink/75">{p.address}</p> : null}
          </div>
          <KosBuilding className="mx-auto w-full max-w-[380px] md:row-span-2" rooms={rs.filter((r) => r.status !== "inactive").map((r) => ({ number: r.number, floor: r.floor, state: busy.has(r.id) ? "isi" : r.status === "maintenance" ? "servis" : "kosong" }))} />
          <div className="flex flex-wrap gap-2">
            <a href="#booking" className="btn btn-primary min-h-12 px-6 text-base">Booking kamar</a>
            {p.phone ? <a className="btn btn-wa min-h-12" target="_blank" rel="noopener" href={waLink(p.phone, `Halo, saya tertarik dengan ${p.name}. Apakah masih ada kamar kosong?`)}><Icon name="wa" className="size-4" /> Tanya via WA</a> : null}
          </div>
        </div>
      </section>
      {p.description ? <p className="mt-6 max-w-3xl text-[17px] whitespace-pre-line">{p.description}</p> : null}

      <h2 className="mt-8 mb-3 text-2xl">Tipe kamar</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {types.map((ty) => (
          <div key={ty.id} className="card card-pad">
            <div className="flex items-start justify-between gap-3"><h3 className="text-lg font-bold">{ty.name}</h3><Badge tone={free(ty.id) ? "ok" : "mute"}>{free(ty.id) ? `${free(ty.id)} kosong` : "Penuh"}</Badge></div>
            <p className="mt-2 money text-2xl font-extrabold">{rp(ty.price)}<span className="text-base font-semibold text-muted"> / bulan</span></p>
            {ty.p6 || ty.p12 ? <p className="text-[13px] text-muted">{[ty.p3 ? `3 bulan ${rp(ty.p3)}` : "", ty.p6 ? `6 bulan ${rp(ty.p6)}` : "", ty.p12 ? `1 tahun ${rp(ty.p12)}` : ""].filter(Boolean).join(", ")}</p> : null}
            {ty.facilities ? <ul className="mt-3 flex flex-wrap gap-1.5">{ty.facilities.split(",").map((f) => f.trim()).filter(Boolean).map((f) => <li key={f} className="rounded-full bg-sunk px-2.5 py-1 text-[13px] font-medium ring-1 ring-line">{f}</li>)}</ul> : null}
            {ty.deposit ? <p className="mt-3 text-[13px] text-muted">Deposit {rp(ty.deposit)}, dikembalikan saat keluar.</p> : null}
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {p.rules ? <section><h2 className="mb-3 text-2xl">Peraturan</h2><div className="card card-pad text-[15px] whitespace-pre-line">{p.rules}</div></section> : <div />}
        <section id="booking" className="scroll-mt-6">
          <h2 className="mb-3 text-2xl">Booking kamar</h2>
          <form action={createBooking} className="card card-pad grid gap-4">
            {gagal ? <p role="alert" className="rounded-xl bg-late-50 p-3 text-[15px] font-semibold text-late">{ERR[gagal] || ERR.data}</p> : null}
            <input type="hidden" name="slug" value={slug} />
            <input name="website" tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden="true" />
            <label className="label">Nama lengkap<input name="name" required maxLength={80} /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="label">No. WhatsApp<input name="phone" type="tel" inputMode="tel" required placeholder="08xxxxxxxxxx" /></label>
              <label className="label">Email<input name="email" type="email" /></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="label sm:col-span-1">Tipe kamar<select name="typeId">{types.map((ty) => <option key={ty.id} value={ty.id} disabled={!free(ty.id)}>{ty.name}{free(ty.id) ? "" : " (penuh)"}</option>)}</select></label>
              <label className="label">Tanggal masuk<input type="date" name="moveIn" required min={t} defaultValue={addDays(t, 7)} /></label>
              <label className="label">Lama sewa<select name="months" defaultValue="1">{Array.from({ length: 12 }, (_, k) => k + 1).map((m) => <option key={m} value={m}>{m} bulan</option>)}</select></label>
            </div>
            <label className="label">Pesan untuk pengelola<textarea name="note" rows={2} maxLength={500} placeholder="Misal: kuliah di kampus mana, bawa motor atau tidak" /></label>
            {p.dpAmount ? <p className="rounded-xl bg-sunk p-3 text-[15px]">Setelah mengirim, kamu bisa membayar DP <b className="money">{rp(p.dpAmount)}</b> secara online. DP dipotong dari pembayaran pertama.</p> : null}
            <div><Submit className="btn btn-primary min-h-12 px-6" pendingText="Mengirim">Kirim booking</Submit></div>
          </form>
        </section>
      </div>
    </div>
  );
}
