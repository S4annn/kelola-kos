import Link from "next/link";
import Image from "next/image";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-2 z-40 mx-2 sm:top-3 sm:mx-4">
        <div className="panel mx-auto flex max-w-6xl items-center justify-between gap-4 !rounded-2xl px-3 py-2 sm:px-4">
          <Link href="/" className="flex items-center gap-2.5 font-display text-[19px] font-bold tracking-[-0.02em]"><Image src="/icons/icon.svg" alt="" width={32} height={32} unoptimized className="size-8 rounded-[9px] shadow-[0_6px_14px_-6px_rgb(14_107_87/.8)]" />Juragan Kos</Link>
          <nav className="flex items-center gap-1 text-[15px] font-semibold" aria-label="Menu">
            <Link href="/#fitur" className="hidden rounded-lg px-3 py-2 text-muted hover:text-ink sm:inline">Fitur</Link>
            <Link href="/#harga" className="hidden rounded-lg px-3 py-2 text-muted hover:text-ink sm:inline">Harga</Link>
            <Link href="/masuk" className="btn btn-primary btn-sm ml-1">Masuk</Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-8 text-sm text-muted">
        <p>Juragan Kos, aplikasi manajemen kos-kosan.</p>
        <nav className="flex gap-4" aria-label="Tautan kaki">
          <Link className="hover:text-ink" href="/privasi">Kebijakan privasi</Link>
          <Link className="hover:text-ink" href="/ketentuan">Ketentuan layanan</Link>
        </nav>
      </footer>
    </div>
  );
}
