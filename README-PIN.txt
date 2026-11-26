# MASTER LBKB — gerbang PIN Cloudflare Worker

Paket ini mempertahankan halaman MASTER LBKB yang ada dan menambahkan pemeriksaan PIN di sisi server.

## Isi paket
- `public/index.html` — aplikasi MASTER LBKB versi saat ini (masih memakai IndexedDB/lokal browser).
- `worker.js` — pemeriksaan PIN, sesi cookie HttpOnly, dan logout API.
- `wrangler.toml` — konfigurasi Worker + static assets + pembatasan percobaan PIN.

## Penting
- Jangan masukkan PIN ke file HTML, JavaScript browser, GitHub README, atau chat.
- PIN disimpan sebagai Cloudflare Worker Secret bernama `APP_PIN`.
- PIN wajib tepat 6 digit.
- Sesi berlaku 8 jam dan cookie bersifat HttpOnly, Secure, SameSite=Strict.
- Pembatasan percobaan PIN: 5 permintaan per 60 detik per alamat IP per lokasi Cloudflare. Cloudflare menyatakan rate limiting ini bersifat perkiraan dan dapat berbeda antar lokasi.
- Tahap ini hanya memasang gerbang PIN. Penyimpanan data aplikasi masih lokal di browser; integrasi Supabase belum dilakukan.

## Pemasangan melalui GitHub + Cloudflare
1. Simpan salinan/backup repository lama sebelum mengganti file.
2. Letakkan `worker.js` dan `wrangler.toml` di root repository.
3. Ganti `index.html` root lama dengan `public/index.html` dari paket (atau pindahkan file itu ke folder `public` dengan nama `index.html`).
4. Commit dan push ke branch `main`.
5. Di Cloudflare Worker `master-lbkb`, buka Settings > Variables and Secrets.
6. Tambahkan secret:
   - Name: `APP_PIN`
   - Value: PIN 6 digit pilihan Anda (jangan kirim melalui chat).
7. Simpan secret dan tunggu deployment otomatis dari GitHub. Jika dashboard tidak otomatis menjalankan konfigurasi Wrangler, gunakan deploy berbasis Wrangler sesuai integrasi repository.

## Catatan nama file
Karena konfigurasi Wrangler menggunakan `public/` sebagai folder aset, file aplikasi harus berada di `public/index.html`. Jangan menyimpan `worker.js` di dalam folder `public`.
