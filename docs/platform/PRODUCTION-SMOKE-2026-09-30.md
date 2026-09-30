# Production Browser Smoke — 30 September 2026

Status: **in progress**, bukan full acceptance/cutover.

## Browser dan batas otorisasi

- In-app browser Codex berhasil dikendalikan melalui integrasi browser alternatif setelah jalur koneksi awal gagal.
- Pengujian memakai sesi UtiClass/UtiPlay yang sudah aktif, tanpa membaca credential atau membuat user/token baru.
- Dibuat dua match smoke melalui UI biasa. Tidak ada commit, push, deploy, migration, import, atau penghapusan production.
- Frontend production yang diuji belum memuat perbaikan controller lokal di bawah.

## Word Pull: lobby dan refresh

- Match: `abed69f5-3dab-4fbd-b859-cb7af583f02a`.
- Host memilih starter pack (20 prompt/visual), target 5 tarikan; match dan PIN berhasil dibuat.
- Join URL/QR ditampilkan. Tautan dibuka langsung; scanning kamera/HP belum diuji.
- Akun Host juga berhasil mengisi Aurora dan melakukan Ready; Host menampilkan Aurora siap dan Solar kosong.
- Refresh Host mempertahankan match, PIN, dan status Ready Aurora.
- Start tetap disabled ketika Solar belum Ready, sesuai kontrak dua tim.
- Akun kedua diperlukan karena backend membatasi satu akun pada satu tim dalam match. Tidak dilakukan bypass assignment, pemalsuan user, atau perubahan backend untuk melewati gate ini.
- Ready/start kedua tim, wrong/cooldown, accepted, victory/report, refresh saat playing, reconnect, dan rematch production masih terbuka.

### Defect yang direproduksi

Reload controller dari URL QR generik tanpa `team` kembali ke **Pilih Tim Tanding**, sementara Aurora terkunci sebagai sudah terisi oleh akun yang sama.

Penyebab pada `WordPullOnlineController.tsx`:

1. Assignment `viewer.team` diabaikan ketika `viewer.role` adalah `host`, padahal Host boleh juga menjadi controller.
2. Flag `joined` hanya berasal dari state lokal, hilang saat refresh. Bahkan viewer controller dengan tim server dapat kehilangan Ready/input jawaban pada URL QR generik.

Workaround produksi yang dibuktikan: URL dengan `team=aurora` memulihkan controller dan status Ready. Ini bukan bukti perbaikan sudah dideploy.

### Perbaikan lokal

- Gunakan `viewer.team` server tanpa membatasi role Host/controller.
- Turunkan status keanggotaan dari snapshot atau join yang berhasil, sehingga Ready/input pulih setelah reload.
- Tunggu initial snapshot sebelum auto-join dari parameter URL; URL basi tidak mengganti assignment yang sudah ada.
- Saat reconnect, pertahankan form terakhir dengan input disabled sampai koneksi ready; jangan menghilangkan form/jawaban yang sudah diketik.
- Tujuh Playwright recovery/membership regression lulus, termasuk initial snapshot lebih lambat daripada auth bootstrap, akun tanpa assignment, dan disconnect/online recovery. Total suite browser terbaru: **11 lulus**; unit: **17 file/93 lulus**, lint/typecheck/build/diff check hijau.
- Backend tidak diubah; hak akses tetap ditegakkan server.

## Pick A Side: Practice online / No-Camera

- Match: `4551bd3c-c4a5-472a-b35d-f0f8bfcbe118`.
- Memilih **Practice** (bukan tombol fallback **Coba mode latihan**), English IX Quick Review, 5 soal, 8 detik; session resmi dibuat di API UtiPlay.
- Jalur No-Camera → kalibrasi → pemanasan → Ready → game resmi berhasil dijalankan.
- Refresh pada ronde pertama yang locked memulihkan match yang sama, soal 1/5, fase locked, dan mode tanpa kamera.
- Lima ronde resmi dijalankan sampai Reveal, tanpa eliminasi/observasi siswa; soal dan penjelasan berasal dari server.
- **Finish berhasil**: UI menampilkan `Total Ronde 5`, `Ronde Selesai 5`, `Mode Practice`, dan `Laporan tersimpan resmi di UtiPlay`.
- Refresh setelah finish kembali memuat laporan resmi dengan match yang sama, 5/5 ronde, dan mode Practice. Refresh ronde kelima saat locked juga mempertahankan soal dan fase.
- Teramati timeout polling/command dan `net::ERR_ABORTED` pada sebagian request. Respons POST yang berhasil adalah 200; preflight 204 tidak dianggap sebagai hasil mutation.
- Timeout tidak menghalangi penyelesaian setelah recovery/retry, tetapi penyebabnya belum dibuktikan; perlu pembandingan Chrome/Edge dan diagnostik API sebelum menetapkannya sebagai bug hosting atau frontend. Ini bukan bukti flow bebas gangguan.
- Tidak meminta izin kamera/mikrofon. Ini bukan acceptance kamera fisik, privacy capture lengkap, reconnect terkontrol, ataupun 409 recovery.

## Bukti visual lokal sesi

- `C:\Users\Admin\AppData\Local\Temp\utiplay-controller-refresh-defect.png` — controller QR setelah refresh, slot Aurora terkunci.
- `C:\Users\Admin\AppData\Local\Temp\utiplay-word-pull-browser-connected.png` — koneksi browser berhasil membuka Studio Word Pull.
- `C:\Users\Admin\AppData\Local\Temp\utiplay-practice-production-finished.png` — report Practice resmi setelah refresh, 5/5 ronde.

File Temp merupakan bukti sesi, bukan arsip repository permanen. Jangan mengklaim keberadaannya pada mesin lain.

## Gate berikutnya

1. Akun kedua login UtiPlay, mengambil Solar, lalu Ready pada match Word Pull yang sama (bila masih belum expired).
2. Selesaikan wrong/cooldown → accepted → victory/report → rematch.
3. Review dan rilis terpisah perbaikan recovery lokal hanya setelah izin commit/push/deploy.
4. Uji seluruh state refresh/reconnect/409 terkontrol dan device/privacy matrix. Practice/No-Camera lima ronde sampai report sudah memiliki bukti production, bukan pilot kelas/perangkat fisik.

## Kelanjutan lokal setelah pemeriksaan Host berikutnya

Host production masih menampilkan Aurora Ready dan Solar kosong; pertandingan belum dimulai. Sambil menunggu akun kedua, ditambahkan tujuh tes **API fixture lokal** Pick A Side untuk refresh locked/paused/finished, 409, retry network dengan command ID sama, stale snapshot, rematch, dan report outage. Candidate terbaru: **18 browser test + 93 unit test, lint, typecheck aplikasi/E2E, build, dan diff check lulus**.

Tes report outage awalnya menemukan bug: report 503 setelah restore finished menghapus UUID match dari URL dan menyembunyikan error. Fix lokal pada `PickASideHost.tsx` mempertahankan snapshot/UUID, menampilkan error report tanpa klaim tersimpan, lalu memungkinkan refresh untuk mencoba kembali. Tidak ada deploy; ini bukan bukti bug tersebut sudah diperbaiki di production. Detail: `../pick-a-side/REPAIR-R3-CHECKPOINT.md`.
