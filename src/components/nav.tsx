"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ui";

export type NavItem = { href: string; label: string; icon: string; badge?: number };
const isActive = (path: string, href: string) => (href === "/app" ? path === "/app" : path === href || path.startsWith(href + "/"));

export function SideNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Menu utama" className="grid gap-1">
      {items.map((n) => {
        const on = isActive(path, n.href);
        return (
          <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition ${on ? "bg-brand-50 text-brand-600 ring-1 ring-brand-100" : "text-muted hover:bg-sunk hover:text-ink"}`}>
            <Icon name={n.icon} /> <span className="flex-1">{n.label}</span>
            {n.badge ? <span className="rounded-full bg-late px-2 text-[12px] leading-5 font-bold text-white">{n.badge}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const main = items.slice(0, 4), more = items.slice(4);
  const moreOn = more.some((n) => isActive(path, n.href));
  return (
    <>
      {open ? (
        <div className="fixed inset-0 z-40 bg-ink/30 md:hidden" onClick={() => setOpen(false)}>
          <div className="card absolute inset-x-3 bottom-[76px] grid gap-1 p-2" onClick={(e) => e.stopPropagation()} role="menu">
            {more.map((n) => (
              <Link key={n.href} href={n.href} role="menuitem" onClick={() => setOpen(false)} aria-current={isActive(path, n.href) ? "page" : undefined}
                className={`flex min-h-12 items-center gap-3 rounded-xl px-3 font-semibold ${isActive(path, n.href) ? "bg-brand-50 text-brand-600" : "hover:bg-sunk"}`}>
                <Icon name={n.icon} /> <span className="flex-1">{n.label}</span>
                {n.badge ? <span className="rounded-full bg-late px-2 text-[12px] leading-5 font-bold text-white">{n.badge}</span> : null}
              </Link>
            ))}
          </div>
        </div>
      ) : null}
      <nav aria-label="Menu cepat" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {main.map((n) => {
          const on = isActive(path, n.href);
          return (
            <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
              className={`flex min-h-[62px] flex-col items-center justify-center gap-0.5 text-[12px] font-semibold ${on ? "text-brand" : "text-muted"}`}>
              <Icon name={n.icon} className="size-[22px]" /> {n.label}
            </Link>
          );
        })}
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu"
          className={`relative flex min-h-[62px] flex-col items-center justify-center gap-0.5 text-[12px] font-semibold ${moreOn || open ? "text-brand" : "text-muted"}`}>
          {more.some((n) => n.badge) ? <span className="absolute top-2 right-[30%] size-2.5 rounded-full bg-late" aria-label="ada yang perlu dicek" /> : null}
          <Icon name="menu" className="size-[22px]" /> Lainnya
        </button>
      </nav>
    </>
  );
}

export function PropSwitcher({ props, active, action }: { props: { id: string; name: string }[]; active: string; action: (fd: FormData) => void }) {
  if (props.length < 2) return <span className="truncate text-[15px] font-semibold">{props.find((p) => p.id === active)?.name}</span>;
  return (
    <form action={action} className="min-w-0">
      <label htmlFor="prop-switch" className="sr-only">Pilih kos</label>
      <select id="prop-switch" name="id" defaultValue={active} onChange={(e) => e.currentTarget.form?.requestSubmit()} className="min-h-10 max-w-[220px] py-1.5 text-[15px] font-semibold">
        {props.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </form>
  );
}
