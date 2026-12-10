import Link from "next/link";
import { cookies } from "next/headers";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { alerts, bookings } from "@/db/schema";
import { requireUser, getSettings, accessibleProps, today } from "@/lib/server";
import { effectivePlan } from "@/lib/plans";
import { diffDays } from "@/lib/billing";
import { signOut } from "@/auth";
import { SideNav, BottomNav, PropSwitcher, type NavItem } from "@/components/nav";
import { Flash } from "@/components/client";
import { Icon } from "@/components/ui";
import { switchProperty, deleteDemo } from "./actions";

export const metadata = { title: "Dasbor" };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const settings = await getSettings(user.id);
  const access = await accessibleProps(user);
  const active = access.find((a) => a.prop.id === settings.activePropertyId) || access[0];
  const flashData = (await cookies()).get("flash")?.value;
  const out = async () => { "use server"; await signOut({ redirectTo: "/" }); };

  let items: NavItem[] = [];
  let planNote: { text: string; tone: "warn" | "mute" } | null = null;
  if (active) {
    const owner = active.role === "owner", p = active.perms;
    const [{ n: openAlerts }] = owner ? await db.select({ n: sql<number>`count(*)` }).from(alerts).where(and(eq(alerts.propertyId, active.prop.id), isNull(alerts.reviewedAt))) : [{ n: 0 }];
    const [{ n: newBookings }] = await db.select({ n: sql<number>`count(*)` }).from(bookings).where(and(eq(bookings.propertyId, active.prop.id), eq(bookings.status, "new")));
    items = [
      { href: "/app", label: "Beranda", icon: "home" },
      { href: "/app/kamar", label: "Kamar", icon: "door" },
      { href: "/app/tagihan", label: "Tagihan", icon: "receipt" },
      { href: "/app/penghuni", label: "Penghuni", icon: "people" },
      ...(owner ? [{ href: "/app/periksa", label: "Pemeriksaan", icon: "shield", badge: Number(openAlerts) || undefined }] : []),
      ...(owner || p.payment ? [{ href: "/app/setoran", label: "Setoran tunai", icon: "cash" }] : []),
      ...(owner || p.finance ? [{ href: "/app/keuangan", label: "Keuangan", icon: "chart" }] : []),
      ...(owner || p.checkin ? [{ href: "/app/booking", label: "Booking", icon: "calendar", badge: Number(newBookings) || undefined }] : []),
      ...(owner || p.tickets ? [{ href: "/app/perbaikan", label: "Perbaikan", icon: "wrench" }] : []),
      ...(owner || p.notices ? [{ href: "/app/pengumuman", label: "Pengumuman", icon: "megaphone" }] : []),
      ...(owner ? [{ href: "/app/penjaga", label: "Penjaga", icon: "key" }, { href: "/app/aktivitas", label: "Log aktivitas", icon: "list" }, { href: "/app/langganan", label: "Langganan", icon: "star" }, { href: "/app/pengaturan", label: "Pengaturan", icon: "gear" }] : []),
    ];
    if (owner) {
      const t = today(), plan = effectivePlan(settings, t);
      if (plan.trial && plan.until) planNote = { text: `Uji coba Juragan Plus, sisa ${diffDays(t, plan.until) + 1} hari`, tone: "mute" };
      else if (plan.def.tier !== "gratis" && plan.until && diffDays(t, plan.until) <= 7) planNote = { text: `Paket ${plan.def.name} berakhir ${diffDays(t, plan.until) + 1} hari lagi`, tone: "warn" };
    }
  }
  const switchList = access.map((a) => ({ id: a.prop.id, name: a.role === "staff" ? `${a.prop.name} (penjaga)` : a.prop.name }));
  return (
    <div className="min-h-dvh p-1.5 pb-0 sm:p-3 sm:pb-0 md:grid md:grid-cols-[236px_minmax(0,1fr)] md:p-4 lg:p-6">
      <aside className="hidden md:block">
        <div className="cover sticky top-4 flex h-[calc(100dvh-2rem)] flex-col gap-5 overflow-y-auto rounded-l-xl rounded-r-[3px] py-5 pl-4 lg:top-6 lg:h-[calc(100dvh-3rem)]">
          <Link href="/app" className="px-2 font-serif text-[24px] font-semibold tracking-[-0.01em] text-gold [font-variation-settings:'opsz'_72]">Juragan Kos<span className="mt-0.5 block border-t border-gold/40 pt-1 font-sans text-[11px] font-semibold tracking-[0.18em] text-gold/70 uppercase">Buku kas</span></Link>
          {items.length ? <SideNav items={items} /> : null}
          <div className="mt-auto mr-4 rounded-md bg-white/8 p-3 text-sm text-[#e9e1c6]">
            <p className="truncate font-semibold">{user.name || "Pengguna"}</p>
            <p className="truncate text-[#e9e1c6]/65">{user.email}</p>
            {active?.role === "staff" ? <p className="mt-1 text-[13px] font-semibold text-gold">Masuk sebagai penjaga</p> : null}
            <form action={out} className="mt-2"><button className="inline-flex min-h-10 items-center gap-2 font-semibold text-[#e9e1c6]/75 hover:text-white"><Icon name="logout" className="size-4" /> Keluar</button></form>
          </div>
        </div>
      </aside>
      <div className="sheet min-w-0 md:min-h-[calc(100dvh-2rem)] md:rounded-l-none lg:min-h-[calc(100dvh-3rem)]">
        <header className="sticky top-0 z-30 flex min-h-[60px] items-center gap-3 rounded-t-lg border-b border-line bg-bg/90 px-4 backdrop-blur md:rounded-tl-none md:px-8">
          <Link href="/app" className="font-serif text-[22px] font-semibold md:hidden" aria-label="Juragan Kos, beranda">J<span className="text-brand">K</span></Link>
          {active ? <PropSwitcher props={switchList} active={active.prop.id} action={switchProperty} /> : null}
          {planNote ? <Link href="/app/langganan" className={`hidden rounded-full px-3 py-1 text-[13px] font-semibold lg:inline ${planNote.tone === "warn" ? "bg-warn-50 text-warn" : "bg-sunk text-muted ring-1 ring-line"}`}>{planNote.text}</Link> : null}
          <div className="ml-auto flex items-center gap-2">
            {active && (active.role === "owner" || active.perms.checkin) ? <Link href="/app/checkin" className="btn btn-primary btn-sm"><Icon name="plus" className="size-4" /> Check-in</Link> : null}
            <form action={out} className="md:hidden"><button className="btn btn-sm" aria-label="Keluar dari akun"><Icon name="logout" className="size-4" /></button></form>
          </div>
        </header>
        {active?.prop.demo && active.role === "owner" ? (
          <div className="mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warn/20 bg-warn-50 px-4 py-3 text-sm md:mx-8">
            <p><b>Kos contoh.</b> Semua nama dan angka di sini bukan data asli.</p>
            <form action={deleteDemo}><button className="btn btn-sm">Hapus kos contoh</button></form>
          </div>
        ) : null}
        <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-28 md:px-8 md:pt-7 md:pb-14">{children}</main>
      </div>
      {items.length ? <BottomNav items={items} /> : null}
      <Flash data={flashData ? decodeURIComponent(flashData) : undefined} />
    </div>
  );
}
