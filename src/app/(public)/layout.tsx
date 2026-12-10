import Link from "next/link";
import Image from "next/image";
import { Icon } from "@/components/ui";
import { ThemeToggle } from "@/components/theme";
import { LangToggle } from "@/components/lang";
import { getLang } from "@/lib/i18n";
import { COPY } from "@/lib/copy";
import { CONTACT, waDisplay, waHref } from "@/lib/contact";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  const c = COPY[lang];
  const wa = waHref(CONTACT.wa, c.footer.waText);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-2 z-40 mx-2 sm:top-3 sm:mx-4">
        <div className="panel mx-auto flex max-w-6xl items-center justify-between gap-2 !rounded-2xl px-3 py-2 sm:px-4">
          <Link href="/" className="flex min-w-0 items-center gap-2.5 font-display text-[19px] font-bold tracking-[-0.02em]"><Image src="/icons/icon.svg" alt="" width={32} height={32} unoptimized className="size-8 rounded-[9px] shadow-[0_6px_14px_-6px_rgb(14_107_87/.8)]" /><span className="truncate">Juragan Kos</span></Link>
          <nav className="flex items-center gap-1 text-[15px] font-semibold" aria-label={c.nav.menu}>
            <Link href="/#fitur" className="hidden rounded-lg px-3 py-2 text-muted hover:text-ink md:inline">{c.nav.features}</Link>
            <Link href="/#harga" className="hidden rounded-lg px-3 py-2 text-muted hover:text-ink md:inline">{c.nav.pricing}</Link>
            <LangToggle lang={lang} />
            <ThemeToggle labels={c.theme} />
            <Link href="/masuk" className="btn btn-primary btn-sm ml-1">{c.nav.login}</Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mx-auto w-full max-w-6xl px-5 pt-10 pb-24 text-[15px] sm:pb-10">
        <div className="grid gap-8 border-t border-line pt-8 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <p className="flex items-center gap-2.5 font-display text-[19px] font-bold"><Image src="/icons/icon.svg" alt="" width={28} height={28} unoptimized className="size-7 rounded-[8px]" />Juragan Kos</p>
            <p className="mt-2 max-w-xs text-muted">{c.footer.tagline}</p>
          </div>
          <div>
            <p className="font-bold">{c.footer.contact}</p>
            <ul className="mt-3 grid gap-2 text-muted">
              <li><a className="inline-flex items-center gap-2 hover:text-ink" href={wa} target="_blank" rel="noopener"><Icon name="wa" className="size-4 text-ok" />{waDisplay(CONTACT.wa)}</a></li>
              <li><a className="inline-flex items-center gap-2 break-all hover:text-ink" href={`mailto:${CONTACT.email}`}><Icon name="mail" className="size-4 text-brand" />{CONTACT.email}</a></li>
            </ul>
          </div>
          <div>
            <p className="font-bold">{c.footer.legal}</p>
            <ul className="mt-3 grid gap-2 text-muted">
              <li><Link className="hover:text-ink" href="/#harga">{c.nav.pricing}</Link></li>
              <li><Link className="hover:text-ink" href="/privasi">{c.footer.privacy}</Link></li>
              <li><Link className="hover:text-ink" href="/ketentuan">{c.footer.terms}</Link></li>
            </ul>
          </div>
        </div>
        <p className="mt-8 text-[13px] text-muted">© {new Date().getFullYear()} Juragan Kos</p>
      </footer>
      <a href={wa} target="_blank" rel="noopener" aria-label={c.waFloat}
        className="group fixed right-4 bottom-4 z-40 flex items-center gap-2 rounded-full bg-[#1fa855] p-3.5 text-white shadow-[0_12px_28px_-10px_rgb(31_168_85/.9)] transition hover:-translate-y-0.5 hover:bg-[#1b9a4d] sm:right-6 sm:bottom-6 sm:px-5">
        <Icon name="wa" className="size-6" />
        <span className="hidden text-[15px] font-semibold sm:inline">{c.waFloat}</span>
      </a>
    </div>
  );
}
