# Pick A Side — Fase 8 Checkpoint: Deteksi Gerak On-Device

Tanggal: 20 Desember 2026 (verifikasi lokal 21 Desember 2026)
Status: **selesai di source dan terverifikasi lokal** — belum dideploy; pengujian kamera fisik/proyektor tetap terpisah.

## Tujuan fase

Menambahkan deteksi gerak per zona (A / TENGAH / B) di Pick A Side Host yang berjalan
sepenuhnya on-device, opsional, dengan fallback manual yang tidak berubah.

## Kontrak yang dipenuhi

- **Tanpa endpoint/backend baru**; tidak ada upload/storage frame, video, audio, atau data wajah.
  Semua pemrosesan terjadi di canvas kecil 64×36 per zona di perangkat.
- **Tetap jalan tanpa kamera**; panel deteksi hanya muncul bila stream kamera ada dan bukan
  No-Camera Mode. Default `Deteksi otomatis` OFF dan `Kunci otomatis` OFF.
- **Sampling hemat**: interval 100 ms (≤10 fps), memakai `requestVideoFrameCallback` dengan
  fallback `requestAnimationFrame`; engine berhenti dan canvas dikecilkan ke 1×1 saat cleanup.
- **State machine tetap sumber kebenaran**: deteksi hanya menghasilkan rekomendasi
  `{ zone, confidence, status }`; tombol `Kunci A/B` dan auto-lock memanggil `handleLock()`
  yang sama (termasuk jalur server online). Auto-lock hanya aktif bila guru menyalakannya.
- **Aksesibilitas & preferensi**: badge `Deteksi gerak: aktif/nonaktif`, meter `role="meter"`
  dengan `aria-valuetext`, `aria-live` untuk sinyal zona, label teks + garis bawah (tidak
  bergantung warna saja), keyboard/spasi kontrol lama tidak berubah, reduced-motion mematikan
  transisi lewat aturan CSS yang sudah ada, mute/fullscreen tidak berubah.
- **Tracking kamera**: `use-camera-stream.ts` tidak diubah; track berhenti saat switch, finish,
  atau unmount. Mirror default dihormati saat sampling sehingga zona A layar sesuai sisi kanan
  sumber kamera.
- **Persistensi preferensi**: `utiplay.pick-a-side.motion` dan `utiplay.pick-a-side.auto-lock`
  di localStorage (default `false`); mematikan deteksi memaksa auto-lock OFF.
- **Round isolation**: rekomendasi zona di-clear saat fase `answering` dimulai agar zona ronde
  sebelumnya tidak memicu auto-lock ronde berikutnya.

## Logika murni (`motion-zones.ts`)

- `zoneDeltas(previous, current)` — mean absolute luminance difference per zona, 0..1.
- `rgbaToGray(data, pixelCount)` — konversi RGBA ke luminance byte.
- `emaDeltas(previous, current, alpha)` — smoothing EMA (alpha default 0,5).
- `motionThresholds(baseline)` — masuk ≥ 1,8× baseline, keluar ≤ 1,2× (baseline floor 0,006).
- `motionMeterValue(delta, baseline)` — normalisasi 0..1 untuk meter dan confidence
  (`delta / baseline / 4`, dibatasi 0..1).
- `decideZone(state, { deltas, timestampMs })` — state machine murni: kalibrasi 2 detik saat
  fase `calibration`, lalu hysteresis + minimal 3 frame konsisten + debounce 400 ms; menangani
  zona tengah/ambigu tanpa rekomendasi.
- Output publik: `{ zone: 'A' | 'B' | null, confidence, status: 'idle' | 'calibrating' | 'active' }`
  plus `deltas`, `baseline`, `calibrationProgress`, `active`.

## Engine & hook (`use-motion-zones.ts`)

- `createMotionZoneEngine({ video, canvases, isMirrored, initialState })` — sampling tiga crop
  kanvas 64×36 (A 0–44%, tengah 44–56%, B 56–100%; dipetakan ke sumber kiri/kanan saat mirror),
  throttle 100 ms, `process(timestampMs)`, `clearDecision()`, `reset()`, `dispose()`,
  `getState()`, `getDecision()`. Tidak ada penyimpanan frame; hanya frame grayscale sebelumnya
  di memori.
- `useMotionZones({ video, stream, enabled, mirrored })` — membuat/membersihkan engine dan
  callback frame; tidak aktif saat `enabled` false atau tanpa stream.

## UI & integrasi Host

- `MotionZonePanel.tsx`: badge status, toggle `Deteksi otomatis`, toggle `Kunci otomatis`
  (disabled saat deteksi nonaktif), sinyal `aria-live`, tombol `Kunci A/B · yakin N%` yang
  disorot saat yakin, dan meter tiga zona.
- `PickASideHost.tsx`: hook `onVideoElement` pada `StageVideo`/`CameraStage` untuk
  calibration dan gameplay, hook `useMotionZones`, persistensi toggle, reset saat `answering`,
  efek auto-lock yang memanggil `handleLock()`.
- `pick-a-side.css`: gaya panel `.pick-side-motion*` dan media query ringkas; reduced-motion
  existing menonaktifkan transisi.

## Tes

- Unit + integrasi engine dengan canvas tiruan: `src/test/pick-a-side-motion.test.ts` — 8 tes
  (zoneDeltas/RGBA, EMA/threshold/meter, kalibrasi 2 detik, idle, minimal 3 frame + debounce,
  hysteresis, rekomendasi B/tengah/ambigu, engine canvas tiruan + mirror crop + throttle +
  clear + dispose).
- E2E: `e2e/pick-a-side-motion.spec.ts` — 2 tes:
  1. deteksi gerak menyarankan dan mengunci zona A pada 1280×720;
  2. kunci otomatis opsional mengunci zona B pada 1024×600.
- Bukti screenshot & catatan verifikasi: `docs/pick-a-side/evidence/2026-12-20/`
  (`motion-1280x720.png`, `motion-1024x600.png`, `verification.md`).

## Hasil verifikasi lokal

- `npm run typecheck`, `npm run lint`, `npm run test:e2e:typecheck` — lulus.
- `npm test` — **52 file / 338 tes lulus**.
- `npm run build` — lulus.
- Playwright `e2e/pick-a-side-motion.spec.ts` — **2 lulus**.
- Playwright `e2e/pick-a-side.spec.ts` + `e2e/pick-a-side-online-recovery.spec.ts` — **20 lulus**.

## Catatan tes lama yang diselaraskan

Kedua kegagalan berikut sudah ada di HEAD `1bdd56e` (direproduksi di worktree terpisah):

- `e2e/pick-a-side.spec.ts` launcher test masih mengharapkan heading terpisah `Pick A Side`
  dan `Duel Rasi`; landing kini memakai kartu gabungan **Classroom Action**. Tes disesuaikan.
- `e2e/pick-a-side-online-recovery.spec.ts` fixture `failRevealOnce` tidak memperhitungkan
  retry otomatis `mutate()` (hingga 2 kali, command id sama), sehingga retry berhasil dan tes
  gagal. Fixture menjadi `failReveal` sampai dipulihkan; tes memverifikasi seluruh percobaan
  memakai command id/expected_sequence yang sama. Perilaku produksi tidak diubah.

## Batasan

- Belum diverifikasi dengan kamera fisik, pencahayaan kelas nyata, proyektor, atau pengukuran
  FPS di perangkat sekolah; bukti memakai kamera sintetis/fixture Chrome lokal.
- Bukan biometrik/identifikasi siswa; tidak ada klaim akurasi gerak selain sinyal rekomendasi.
- Belum dideploy ke produksi.
