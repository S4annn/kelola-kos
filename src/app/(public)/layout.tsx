import Link from "next/link";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="sheet mx-1.5 my-1.5 flex min-h-[calc(100dvh-0.75rem)] max-w-[1240px] sm:mx-3 flex-col overflow-hidden sm:my-4 sm:min-h-[calc(100dvh-2rem)] md:mx-4 xl:mx-auto">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-4">
        <Link href="/" className="text-[22px] font-serif font-semibold tracking-[-0.01em] [font-variation-settings:'opsz'_72]">Juragan <span className="text-brand">Kos</span></Link>
        <Link href="/masuk" className="btn btn-sm">Masuk</Link>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-8 text-sm text-muted">
        <p>Juragan Kos, aplikasi pengelolaan kos.</p>
        <nav className="flex gap-4" aria-label="Tautan kaki">
          <Link className="hover:text-ink" href="/privasi">Kebijakan privasi</Link>
          <Link className="hover:text-ink" href="/ketentuan">Ketentuan layanan</Link>
        </nav>
      </footer>
    </div>
  );
}
