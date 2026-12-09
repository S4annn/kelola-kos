# Kelola Kos

Aplikasi web untuk pemilik kos: denah kamar, penghuni, tagihan otomatis, pembayaran online lewat Midtrans, pengingat WhatsApp, dan laporan keuangan.

Next.js 16, Turso (libSQL) dengan Drizzle ORM, Auth.js (login Google), Tailwind CSS 4. Siap deploy di Vercel.

## Fitur

- **Kos dan kamar**: banyak kos per akun, tipe kamar dengan harga bulanan, 3 bulan, 6 bulan, dan tahunan, tambah kamar sekaligus per lantai, denah kamar berupa pelat pintu berwarna status (kosong, terisi, telat bayar, perbaikan).
- **Check-in**: data penghuni dan kontak darurat, deposit, prorata bulan pertama untuk jatuh tempo tanggal tetap, mode penghuni lama (tidak ditagih mundur).
- **Tagihan otomatis**: dibuat 7 hari sebelum jatuh tempo oleh cron harian, denda keterlambatan (nominal sekali atau per hari, dengan hari tenggang dan batas), tagihan lain, tambah rincian atau potongan, hapus denda, batalkan tagihan.
- **Pembayaran**: catat manual (tunai, transfer, QRIS), cicilan, kelebihan bayar menjadi saldo yang otomatis dipakai untuk tagihan berikutnya, kuitansi dengan nominal terbilang, kuitansi publik yang bisa dicetak, pembatalan pembayaran dengan alasan.
- **Pembayaran online (Midtrans Snap)**: tiap tagihan punya link bayar publik (`/bayar/<token>`) untuk penghuni. QRIS, virtual account, dan e-wallet. Status lunas tercatat lewat webhook bertanda tangan, dan dicek ulang ke API Midtrans saat penghuni kembali dari halaman bayar. Kunci Midtrans milik tiap pemilik disimpan terenkripsi (AES-256-GCM), dan uang masuk langsung ke akun Midtrans pemilik.
- **WhatsApp**: tombol tagih, pengingat massal, kuitansi, dan pengumuman dengan pesan yang sudah terisi nama, nominal, dan link bayar. Template pesan bisa diubah.
- **Keluar kos**: rencana keluar (tagihan berhenti dibuat), potongan kerusakan dan kebersihan, potongan 50% deposit bila tanpa pemberitahuan 30 hari, saldo lebih bayar dan deposit dipakai untuk tunggakan, sisanya dihitung untuk dikembalikan.
- **Meteran listrik dan air**: biaya ditambahkan ke tagihan sewa berikutnya.
- **Perbaikan**: papan laporan kerusakan per status, biaya otomatis masuk pengeluaran.
- **Keuangan**: uang masuk, pendapatan (tanpa deposit yang masih dititipkan), pengeluaran per kategori, laba, tunggakan berdasarkan umur, grafik 6 bulan, unduh CSV dan cadangan JSON.
- **Kos contoh** untuk mencoba aplikasi, bisa dihapus dengan satu tombol.

## Menjalankan di komputer sendiri

```bash
npm install
cp .env.example .env.local   # isi AUTH_SECRET, boleh tambahkan ENABLE_DEV_LOGIN=1
npm run db:push              # membuat tabel di local.db
npm run dev
```

Dengan `ENABLE_DEV_LOGIN=1`, halaman masuk menampilkan tombol "Masuk akun uji" yang hanya bekerja dari `localhost`.

Uji logika tagihan: `npm test`.

## Deploy ke Vercel

1. **Database Turso**
   ```bash
   turso db create kelola-kos
   turso db show kelola-kos --url        # TURSO_DATABASE_URL
   turso db tokens create kelola-kos     # TURSO_AUTH_TOKEN
   ```
   Lalu buat tabel: `TURSO_DATABASE_URL=... TURSO_AUTH_TOKEN=... npm run db:push`.

2. **Google OAuth**
   Di Google Cloud Console, buka APIs & Services, lalu Credentials, lalu buat OAuth client ID jenis Web application.
   - Authorized JavaScript origins: `https://domainmu`
   - Authorized redirect URIs: `https://domainmu/api/auth/callback/google`

   Isi juga OAuth consent screen. Halaman `/privasi` dan `/ketentuan` sudah tersedia untuk diisi di sana (tinjau dan sesuaikan teksnya dulu).

3. **Vercel**
   Import repo ini, lalu isi Environment Variables sesuai `.env.example`: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `ENCRYPTION_KEY`, `CRON_SECRET`, `APP_URL`. Jangan isi `ENABLE_DEV_LOGIN`.

   Cron di `vercel.json` berjalan setiap hari pukul 00.05 WIB (17.05 UTC) untuk membuat tagihan dan menghitung denda. Tagihan juga diperiksa setiap kali pemilik membuka dasbor.

4. **Midtrans (dilakukan tiap pemilik kos dari aplikasi)**
   Di aplikasi, buka Pengaturan, lalu Pembayaran online. Isi server key dan client key dari dashboard Midtrans (Settings, Access Keys), lalu salin alamat notifikasi yang ditampilkan ke Midtrans (Settings, Payment, Notification URL). Mulai dengan kunci sandbox (`SB-Mid-server-...`).

## Struktur

- `src/lib/billing.ts`: semua aturan tagihan sebagai fungsi murni (periode, prorata, denda, alokasi pembayaran, keluar kos). Diuji di `billing.test.ts`.
- `src/lib/server.ts`: sesi, kos aktif, pemuatan data, mesin harian.
- `src/lib/gateway.ts`, `src/lib/midtrans.ts`: transaksi Snap, verifikasi tanda tangan, sinkron status.
- `src/app/app/actions.ts`: semua server action dasbor. Setiap aksi memeriksa bahwa data milik kos aktif pengguna.
- `src/app/(tenant)`: halaman publik untuk penghuni (bayar dan kuitansi).
- `src/app/api`: login Auth.js, webhook Midtrans, cron, ekspor.

## Keamanan

- Semua data dibatasi per pemilik. Setiap halaman dan aksi memeriksa kepemilikan kos.
- Link bayar dan kuitansi memakai token acak, bukan ID berurutan.
- Webhook Midtrans memverifikasi `signature_key` (SHA-512) dengan server key pemilik, mencocokkan nominal, dan idempoten berdasarkan ID transaksi.
- Endpoint cron membutuhkan `CRON_SECRET`.

## Yang belum ada

- Login untuk penghuni dan penjaga (saat ini hanya pemilik kos).
- Unggah foto KTP (perlu penyimpanan file seperti Vercel Blob).
- Pengiriman WhatsApp otomatis tanpa menekan tombol (perlu WhatsApp Business API).
