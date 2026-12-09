export const metadata = { title: "Ketentuan layanan" };

export default function Ketentuan() {
  return (
    <article className="mx-auto max-w-2xl px-5 py-10 text-[16px] leading-relaxed [&_h2]:mt-8 [&_h2]:mb-2 [&_p]:mt-3">
      <h1>Ketentuan layanan</h1>
      <p className="text-muted">Halaman ini perlu ditinjau dan disesuaikan oleh pengelola layanan sebelum dipakai umum.</p>
      <h2>Layanan</h2>
      <p>Juragan Kos membantu pemilik kos mencatat kamar, penghuni, tagihan, dan pembayaran. Pemilik kos bertanggung jawab atas kebenaran data yang dimasukkan dan atas persetujuan penghuni untuk menyimpan data mereka.</p>
      <h2>Pembayaran online</h2>
      <p>Pembayaran online diproses oleh Midtrans memakai akun Midtrans milik pemilik kos. Dana masuk langsung ke akun Midtrans pemilik kos sesuai ketentuan Midtrans. Juragan Kos tidak memegang dana penghuni.</p>
      <h2>Ketersediaan</h2>
      <p>Layanan disediakan apa adanya. Pemilik kos disarankan rutin mengunduh laporan dan data penting.</p>
    </article>
  );
}
