# Server WhatsApp otomatis (GOWA)

Juragan Kos mengirim pengingat tagihan lewat [GOWA](https://github.com/aldinokemal/go-whatsapp-web-multidevice), server WhatsApp yang kamu jalankan sendiri.

> GOWA bukan API resmi WhatsApp. Pakai **nomor khusus kos**, bukan nomor pribadi. Nomor bisa dibatasi WhatsApp bila mengirim terlalu banyak pesan ke orang yang tidak menyimpan nomormu. Minta penghuni menyimpan nomor kos supaya lebih aman.

## Yang dibutuhkan
- VPS Linux dengan Docker (1 GB RAM cukup).
- Subdomain, misalnya `wa.domainmu.com`, dengan A record ke IP VPS.
- Port 80 dan 443 terbuka.

## Langkah
1. Salin folder `deploy/gowa` ke VPS.
2. `cp .env.example .env`, lalu isi `WA_DOMAIN`, `GOWA_USER`, dan `GOWA_PASS`. Untuk password acak: `openssl rand -base64 24`.
3. `docker compose up -d`
4. Buka `https://wa.domainmu.com`, masuk dengan username dan password tadi, pilih login, lalu scan QR dengan WhatsApp nomor kos (WhatsApp > Perangkat tertaut > Tautkan perangkat).
5. Di Juragan Kos buka **Pengaturan > WhatsApp otomatis**, isi alamat `https://wa.domainmu.com`, username, dan password, simpan, lalu tekan **Tes kirim**.
6. Pilih jadwal pengingat (misalnya H-1 dan H+3), centang **Aktifkan pengiriman otomatis**, dan simpan.

Pengingat dikirim setiap pagi sekitar jam 08.00 WIB bersama tugas harian aplikasi. Tombol **Kirim pengingat hari ini sekarang** di Pengaturan menjalankannya kapan saja; yang gagal karena server mati akan dicoba lagi.

## Perawatan
- Data login WhatsApp tersimpan di folder `storages`. Jangan dihapus, atau kamu perlu scan QR lagi.
- Pembaruan: `docker compose pull && docker compose up -d`.
- Bila status di Pengaturan menjadi "Belum scan QR", buka alamat GOWA dan scan ulang.
