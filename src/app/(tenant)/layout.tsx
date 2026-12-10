/** Tata letak halaman untuk penghuni (bayar dan kuitansi): tanpa menu pemilik. */
export default function TenantLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="sheet mx-1.5 my-1.5 flex min-h-[calc(100dvh-0.75rem)] max-w-5xl sm:mx-3 flex-col sm:my-4 sm:min-h-[calc(100dvh-2rem)] md:mx-4 lg:mx-auto">
      <main className="flex-1">{children}</main>
      <footer className="px-5 pb-8 text-center text-[13px] text-muted">Dikelola dengan Juragan Kos</footer>
    </div>
  );
}
