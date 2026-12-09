import Link from "next/link";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { properties } from "@/db/schema";
import { requireUser, getSettings } from "@/lib/server";
import { signOut } from "@/auth";
import { SideNav, BottomNav, PropSwitcher } from "@/components/nav";
import { Flash } from "@/components/client";
import { Icon } from "@/components/ui";
import { switchProperty, deleteDemo } from "./actions";

export const metadata = { title: "Dasbor" };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const settings = await getSettings(user.id);
  const props = await db.select({ id: properties.id, name: properties.name, demo: properties.demo }).from(properties).where(eq(properties.ownerId, user.id)).orderBy(properties.createdAt);
  const active = props.find((p) => p.id === settings.activePropertyId) || props[0];
  const flashData = (await cookies()).get("flash")?.value;
  const out = async () => { "use server"; await signOut({ redirectTo: "/" }); };
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="hidden md:block">
        <div className="sticky top-0 flex h-dvh flex-col gap-5 border-r border-line bg-white/80 p-4 backdrop-blur">
          <Link href="/app" className="px-2 pt-1 text-xl font-extrabold tracking-tight">Kelola<span className="text-brand">Kos</span></Link>
          {props.length ? <SideNav /> : null}
          <div className="mt-auto rounded-xl bg-sunk p-3 text-sm">
            <p className="truncate font-semibold">{user.name || "Pemilik kos"}</p>
            <p className="truncate text-muted">{user.email}</p>
            <form action={out} className="mt-2"><button className="inline-flex min-h-10 items-center gap-2 font-semibold text-muted hover:text-ink"><Icon name="logout" className="size-4" /> Keluar</button></form>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex min-h-[60px] items-center gap-3 border-b border-line bg-bg/85 px-4 backdrop-blur md:px-8">
          <Link href="/app" className="text-lg font-extrabold tracking-tight md:hidden">K<span className="text-brand">K</span></Link>
          {active ? <PropSwitcher props={props} active={active.id} action={switchProperty} /> : null}
          <div className="ml-auto flex items-center gap-2">
            {props.length ? <Link href="/app/checkin" className="btn btn-primary btn-sm"><Icon name="plus" className="size-4" /> Check-in</Link> : null}
            <form action={out} className="md:hidden"><button className="btn btn-sm" aria-label="Keluar dari akun"><Icon name="logout" className="size-4" /></button></form>
          </div>
        </header>
        {active?.demo ? (
          <div className="mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warn/20 bg-warn-50 px-4 py-3 text-sm md:mx-8">
            <p><b>Kos contoh.</b> Semua nama dan angka di sini bukan data asli.</p>
            <form action={deleteDemo}><button className="btn btn-sm">Hapus kos contoh</button></form>
          </div>
        ) : null}
        <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-28 md:px-8 md:pt-7 md:pb-14">{children}</main>
      </div>
      {props.length ? <BottomNav /> : null}
      <Flash data={flashData ? decodeURIComponent(flashData) : undefined} />
    </div>
  );
}
