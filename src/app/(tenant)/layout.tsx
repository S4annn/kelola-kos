/** Tata letak halaman untuk penghuni (bayar dan kuitansi): tanpa menu pemilik. */
export default function TenantLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <main className="flex-1">{children}</main>
      <footer className="px-5 pb-8 text-center text-[13px] text-muted">Dikelola dengan Juragan Kos</footer>
    </div>
  );
}
