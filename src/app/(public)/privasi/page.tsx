export const metadata = { title: "Kebijakan privasi" };

export default function Privasi() {
  return (
    <article className="mx-auto max-w-2xl px-5 py-10 text-[16px] leading-relaxed [&_h2]:mt-8 [&_h2]:mb-2 [&_p]:mt-3 [&_li]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-5">
      <h1>Kebijakan privasi</h1>
      <p className="text-muted">Halaman ini perlu ditinjau dan disesuaikan oleh pengelola layanan sebelum dipakai umum.</p>
      <h2>Data yang disimpan</h2>
      <ul>
        <li>Akun pemilik kos dari Google: nama, alamat email, dan foto profil.</li>
        <li>Data yang dimasukkan pemilik kos: kamar, penghuni (nama, nomor WhatsApp, kontak darurat, pekerjaan, kota asal, plat kendaraan), tagihan, pembayaran, pengeluaran, dan catatan perbaikan.</li>
        <li>Akun penjaga: email Google yang didaftarkan pemilik, izin yang diberikan, dan log aktivitas setiap tindakan penjaga (waktu, jenis tindakan, nominal). Log ini bisa dilihat pemilik kos.</li>
        <li>Booking dari halaman publik kos: nama, nomor WhatsApp, email, tanggal masuk, dan pesan calon penghuni. Data ini hanya terlihat oleh pemilik dan penjaga kos tersebut.</li>
        <li>Laporan kerusakan dan pengajuan keluar yang dikirim penghuni lewat portal penghuni.</li>
        <li>Status pembayaran online dari Midtrans untuk tagihan yang dibayar lewat link bayar.</li>
      </ul>
      <h2>Penggunaan data</h2>
      <p>Data hanya dipakai untuk menjalankan fitur aplikasi bagi pemilik kos yang memasukkannya. Data penghuni hanya bisa dilihat oleh pemilik kos yang bersangkutan. Data tidak dijual dan tidak dibagikan ke pihak lain selain penyedia layanan yang diperlukan untuk menjalankan aplikasi (hosting, database, dan Midtrans untuk pembayaran).</p>
      <h2>Kunci Midtrans</h2>
      <p>Server key Midtrans milik pemilik kos disimpan dalam bentuk terenkripsi dan hanya dipakai untuk membuat transaksi dan memeriksa status pembayaran.</p>
      <h2>Penghapusan data</h2>
      <p>Pemilik kos bisa menghapus kos beserta seluruh datanya dari halaman Pengaturan. Permintaan penghapusan akun dapat diajukan ke pengelola layanan.</p>
      <h2>Dasar hukum</h2>
      <p>Pengelolaan data mengacu pada Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi. Pemilik kos bertindak sebagai pengendali data penghuninya.</p>
    </article>
  );
}
