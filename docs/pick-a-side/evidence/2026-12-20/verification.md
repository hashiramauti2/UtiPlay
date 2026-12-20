# Pick A Side Fase 8 — Verifikasi & Bukti

Tanggal: 20 Desember 2026 (verifikasi lokal dijalankan 21 Desember 2026 dini hari WITA)
Lingkungan: Windows, `C:\laragon\www\UtiPlay`, branch `main`, baseline `1bdd56e`
Backend tidak diubah (`C:\laragon\www\UtiPlay-API` tidak disentuh).

## Bukti visual

- `motion-1280x720.png` — deteksi gerak aktif, sinyal zona A, tombol `Kunci A · yakin N%` tersorot, meter per zona, panel muat pada 1280×720.
- `motion-1024x600.png` — `Kunci otomatis` aktif dan ronde terkunci ke zona B pada 1024×600.

Kedua screenshot dihasilkan oleh `e2e/pick-a-side-motion.spec.ts` memakai kamera sintetis
(canvas lokal `captureStream`) dengan blok terang yang digerakkan ke sisi sumber kamera.
Karena tampilan panggung default dicerminkan, blok sisi kanan sumber tampil di zona A layar
dan sebaliknya. Tidak ada upload/storage frame, video, audio, atau data wajah.

## Perintah verifikasi (lokal, final)

| Perintah | Hasil |
|---|---|
| `npm run typecheck` | lulus |
| `npm run lint` | lulus |
| `npm run test:e2e:typecheck` | lulus |
| `npm test` | **52 file / 338 tes lulus** (termasuk `src/test/pick-a-side-motion.test.ts` 8 tes) |
| `npm run build` | lulus |
| `npx playwright test e2e/pick-a-side-motion.spec.ts --reporter=line` | **2 lulus** |
| `npx playwright test e2e/pick-a-side.spec.ts e2e/pick-a-side-online-recovery.spec.ts --reporter=line` | **20 lulus** |

Playwright memakai konfigurasi repo: Chrome sistem, `baseURL http://127.0.0.1:5174`,
`--use-fake-device-for-media-stream`, 1 worker. Tes dijalankan berurutan (tidak paralel).

## Catatan regresi tes lama

Saat verifikasi awal, dua tes lama gagal. Keduanya direproduksi pada worktree bersih di
HEAD `1bdd56e` (sebelum perubahan Fase 8), jadi pre-existing dan bukan regresi motion:

1. `e2e/pick-a-side.spec.ts` — "launcher tetap membuka Pick A Side dan Duel Rasi".
   Landing sudah memakai kartu gabungan **Classroom Action** (`Duel Rasi · Pick A Side · Mystery Board`,
   tautan `?game=classroom-action`). Tes disesuaikan ke kontrak landing terkini; tetap memastikan
   tidak ada `<canvas>` Phaser eager.
2. `e2e/pick-a-side-online-recovery.spec.ts` — "network failure mempertahankan locked dan retry
   memakai command id yang sama". `PickASideApiClient.mutate()` sengaja melakukan retry otomatis
   (hingga 2 kali) dengan body/command id yang sama. Fixture lama `failRevealOnce` hanya
   menggagalkan request pertama sehingga retry otomatis justru berhasil dan ronde terbuka.
   Fixture diubah menjadi `failReveal` yang tetap gagal sampai tes memulihkannya, dan tes kini
   memverifikasi seluruh percobaan (retry otomatis + klik manual) memakai command id dan
   `expected_sequence` yang sama. Perilaku produksi tidak diubah.

## Batas bukti

- Ini verifikasi lokal/fixture browser, bukan smoke produksi, bukan kamera fisik, dan bukan
  pengukuran FPS di perangkat sekolah nyata.
- Deteksi gerak adalah rekomendasi opsional; tanpa kamera, tanpa toggle, atau saat deteksi
  nonaktif, jalur manual/default tetap identik.
- Belum dideploy ke Vercel/cPanel pada sesi ini.
