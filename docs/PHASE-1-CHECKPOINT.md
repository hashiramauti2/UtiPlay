# Checkpoint Fase 1 — Vertical Slice Lokal Picture to Word

Fase: 1 — Vertical Slice Lokal Picture to Word  
Status: Selesai secara lokal pada 28 Agustus 2026  

## Perubahan utama

- Host Arena React dengan renderer Phaser 2D yang dimuat dinamis.
- Placeholder maskot Aurora dan Solar, Word Star, serta jalur pull dua arah dari `-5` sampai `5`.
- Controller React untuk Aurora dan Solar dengan input keyboard dan tombol submit.
- State machine lokal untuk `idle`, `countdown`, `active`, `wrong`, `correct`, `timeout`, dan `victory`.
- Cooldown jawaban salah selama 2 detik hanya untuk tim yang salah; lawan tetap dapat menjawab.
- Waktu ronde default 20 detik, transisi ronde 2,5 detik, dan target kemenangan 5 pull.
- Sinkronisasi mock antar-tab melalui action pada browser storage dengan Host sebagai satu-satunya pemilik timer.
- Cleanup Phaser pada unmount dan audio Phaser dinonaktifkan sampai fase audio/polish.

## File penting

- `src/games/word-pull/mock-match.ts`
- `src/games/word-pull/use-mock-match.ts`
- `src/games/word-pull/WordPullHost.tsx`
- `src/games/word-pull/WordPullController.tsx`
- `src/games/word-pull/WordPullPhaserArena.tsx`
- `src/test/mock-match.test.ts`
- `src/test/registry.test.ts`

## Keputusan yang diambil

- UtiPlay memakai port lokal 5174 karena port 5173 dipakai Vite UtiClass.
- Pull position mock bersifat signed: Aurora menuju `-5`, Solar menuju `5`, dan posisi awal `0`.
- Host adalah pemilik countdown, waktu ronde, cooldown completion, dan transisi ronde agar membuka controller tambahan tidak mempercepat waktu.
- Local storage hanya sarana vertical slice; server UtiClass tetap menjadi sumber kebenaran pada fase integrasi.

## Command yang benar-benar dijalankan

```text
npm run lint
npm run typecheck
npm test
npm run build
git diff --check
```

## Hasil pengujian

- ESLint lulus tanpa error/warning.
- TypeScript typecheck lulus.
- Vitest: 2 file dan 9 test lulus.
- Production build lulus; Phaser keluar sebagai lazy chunk terpisah.
- Build memberi warning ukuran chunk Phaser sekitar 1,208 kB (gzip sekitar 332 kB), bukan kegagalan build.

## Bukti visual/manual

- Browser lokal menggunakan tiga tab dengan origin `http://127.0.0.1:5174` untuk Host, Aurora, dan Solar.
- Countdown menuju LIVE muncul konsisten pada ketiga tab.
- Saat Aurora salah, hanya Aurora cooldown; Solar tetap dapat mengetik dan menjawab benar.
- Lima jawaban benar Solar menghasilkan posisi `1 → 2 → 3 → 4 → 5`, lalu Host menampilkan `VICTORY`.
- Keluar dari Host Arena lalu kembali menghasilkan jumlah canvas `1 → 0 → 1`.
- Hot reload komponen Phaser mempertahankan jumlah canvas `1 → 1` dan tidak menghasilkan error browser baru.

## Risiko atau known issues

- Visual masih prototype; maskot, Energy Ribbon, motion, audio, dan hierarchy final adalah ruang lingkup Fase 2.
- Phaser adalah chunk besar meskipun sudah lazy-loaded; evaluasi preload dan loading state dilakukan pada Fase 2/5.
- Mock storage bukan pengganti authorization, server lock, idempotency, dan realtime recovery.
- Backend UtiClass belum diubah pada fase ini.

## Perubahan terhadap PRD

- Tidak ada perubahan lingkup MVP.
- Implementasi dikoreksi mengikuti konfigurasi PRD: waktu ronde 20 detik, cooldown salah 2 detik, dan pull bergerak ke sisi tim pemenang ronde.

## Keputusan yang dibutuhkan dari pemilik produk

- Setujui atau revisi arah prototype cosmic saat ini sebelum polish visual Fase 2.
- Setujui karakter dasar/siluet placeholder Aurora dan Solar sebelum aset maskot dibuat.

## Langkah berikutnya

Mulai Fase 2 setelah checkpoint visual: tetapkan token desain, prototype Energy Ribbon dan motion Word Star, loading state Phaser, audio cues, reduced motion, serta QA viewport Host dan controller.
