# MASTER LBKB

Aplikasi rekap hasil baca dengan impor Excel per periode, rekap 20 kode baca, pemetaan 16 petugas dari awalan KODE_RBM, dan monitoring progres.

## Format impor
File Excel menggunakan kolom: `NOMOR`, `IDPEL`, `BLTH`, `NAMA`, `ALAMAT`, `TARIF`, `DAYA`, `KDBACA`, `KODE_RBM`, `TGLBACA`, `STAN_METER`, `STAN_BACA`, `PEMKWH`, `JAMNYALA`.

## Logika petugas
Aplikasi mencocokkan 6 karakter pertama `KODE_RBM` dengan master petugas. Huruf tambahan A–G setelah awalan tidak mengubah petugas.

## Logika monitoring
Monitoring PROGRES membandingkan pasangan `IDPEL + KDBACA` antara dua periode yang dipilih pengguna:
- Ada pada kedua periode: **Tindak Lanjut**
- Hanya ada pada periode sebelumnya: **Sukses**
- Hanya ada pada periode sekarang: **Baru**

Jika KDBACA berubah untuk IDPEL yang sama, pasangan kode lama menjadi **Sukses** dan pasangan kode baru menjadi **Baru**. Filter kode baca dapat memilih satu kode atau semua kode.

## Menjalankan
Buka `index.html` di browser modern. Prototipe ini menyimpan data di IndexedDB pada browser/perangkat yang digunakan. Belum terhubung ke Supabase; jangan anggap data sudah tersinkron antarperangkat.

## Supabase
File `supabase/schema.sql` berisi skema database dan master kode/petugas. Jalankan di SQL Editor pada project Supabase khusus MASTER LBKB setelah project disiapkan. Kebijakan akses data perlu disesuaikan dengan sistem login sebelum aplikasi dipublikasikan untuk penggunaan data nyata.

**Keamanan:** jangan pernah memasukkan `service_role key`, password database, atau data pelanggan asli ke repository GitHub Public.
Trigger deployment MASTER LBKB lokal
