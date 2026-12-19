# Konteks repository UtiPlay

Frontend: `C:\laragon\www\UtiPlay`. Backend terkait: `C:\laragon\www\UtiPlay-API`.

## Rencana produk lintas chat

- **Mulai sesi baru dari sini:** [docs/HANDOFF-NEXT-SESSION.md](docs/HANDOFF-NEXT-SESSION.md) — status Gelombang 1, tugas berikutnya (1.8), titik kode penting, aturan, dan perintah verifikasi. Cukup baca file ini + AUDIT.md; tidak perlu membaca seluruh repo.
- PRD Bank Soal, Live Tournament, Misi Arcade, serta akses tamu/terkunci/terjadwal: [PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md](PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md).
- Fase aktif, pekerjaan tersisa, bukti, dan handoff: [docs/game-modes/TOURNAMENT-MISSIONS-CHECKPOINT.md](docs/game-modes/TOURNAMENT-MISSIONS-CHECKPOINT.md).
- Skenario pengguna: lomba Sumpah Pemuda memakai bank 150 soal; 18 kelas masing-masing 3 perwakilan, total 54 siswa menjawab sendiri. Peringkat individual, kelas asal untuk roster/rekap.
- Target rancangan bank baru 500 soal dan uji live 54/60 peserta belum merupakan kemampuan produksi. Batas source pada audit 28 Oktober 2026 adalah 50 soal paket Arcade dan default 30 peserta room; periksa source/env aktual untuk pekerjaan baru.
- Cakupan penuh juga mencakup Misi Arcade dan jadwal akses. Selesai Live Tournament tidak berarti seluruh roadmap selesai.

Status implementasi terbaru berada pada checkpoint, bukan pada ringkasan statis ini. PRD/penunjuk ini adalah konteks produk, bukan permintaan otomatis untuk mulai implementasi atau deployment. Mode yang sudah ada mempunyai kontrak pada PRD masing-masing; indeksnya ada di README.
