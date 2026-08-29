# Phase 6 Checkpoint — Konten Pilot, Laporan Minimum, dan Uji Kelas

Tanggal mulai: 29 Agustus 2026
Status: berjalan; konten dan teacher flow minimum selesai, pilot kelas terbuka

## Tujuan

Memakai Duel Rasi dalam satu kelas terbatas, mengumpulkan bukti penggunaan nyata, lalu menentukan tuning dan kesiapan rilis terbatas tanpa memasukkan hasil ke nilai akademik.

## Implementasi awal

- Guru dapat mengambil daftar pack aktif beserta jumlah prompt dan kesiapan visual tanpa menerima answer key.
- Host dapat memilih pack dan target kemenangan 3, 5, atau 7 tarikan sebelum membuat match.
- Host pertandingan selesai dapat membuka laporan minimum: pemenang, waktu setup, durasi, ronde benar/timeout, attempt benar/salah/terlambat, dan ringkasan per tim.
- Laporan sengaja tidak mengirim nama siswa maupun jawaban mentah.
- Starter pack memiliki 20 prompt aktif dengan original generated art 768×768 yang telah dioptimalkan ke WebP.
- Review visual menambahkan accepted alias `sunflower` untuk prompt canonical `flower` agar jawaban spesifik yang benar tidak ditolak.

## Keputusan pilot yang direkomendasikan

- Pilot pertama: satu kelas, satu laptop/proyektor Host, dan satu ponsel untuk tiap tim.
- Gunakan target lima tarikan, ronde 20 detik, dan cooldown dua detik sebagai baseline.
- Hasil bersifat aktivitas formatif/fun dan belum masuk nilai akademik.
- Identitas pada lembar observasi hanya memakai match ID dan nama tim, bukan nama siswa.
- Proposal retensi: attempt detail 90 hari; ringkasan match anonim satu tahun ajaran. Kebijakan ini belum diterapkan sampai disetujui pemilik produk.

## Status checklist

- 20 prompt bahasa: review awal lulus.
- 20 visual final: 20/20 selesai dan tercatat provenance-nya.
- Teacher pack selection: selesai.
- Laporan minimum privacy-safe: selesai.
- Skenario dan lembar observasi: selesai disiapkan.
- Retensi/privacy: proposal tersedia, menunggu persetujuan.
- Pilot kelas, metrik, tuning, dan keputusan go/no-go: belum dilakukan.

## Verifikasi

- Backend `UtiplayApiTest`: 20 test, 188 assertion lulus.
- Frontend lint dan typecheck lulus.
- Frontend: 22 unit test lulus.
- Frontend build lulus; entry utama 274,71 kB (gzip 87,53 kB) dan Phaser tetap chunk terpisah 1.208,42 kB (gzip 332,40 kB).

## Batas handoff

- Tidak ada data produksi atau nilai akademik yang diubah.
- Belum ada deployment production.
- Handoff Git tahap awal Fase 6 disetujui pemilik produk; commit dan push dilakukan setelah checkpoint dirapikan.
