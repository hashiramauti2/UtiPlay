# Checkpoint — Bank Soal, Tournament, Misi, dan Akses

Terakhir diperbarui: 28 Oktober 2026 (WITA).

Versi PRD saat ini: **1.3**. Source milestone lomba dikirim ke `origin/main` atas izin pengguna “push kak”; Tournament tetap nonaktif secara default. Aktivasi, migrasi produksi, dan kesiapan 54 perangkat belum disahkan. [Runbook lomba dan rilis](TOURNAMENT-URGENT-RUNBOOK.md).

PRD utama: [PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS](../../PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md).

## Posisi pekerjaan sekarang

- Pengguna meminta mulai pekerjaan mendesak karena lomba besok. Fokus source: Bank Soal Excel, PG bergambar, kode peserta, dan Live Tournament; mode lama dipertahankan.
- **Source lokal tersedia dan teruji secara fungsional.** Dua migrasi tambahan baru dijalankan pada database SQLite testing terisolasi. Flag baru default mati; tidak ada perubahan environment/database produksi.
- Fase aktif: **F1–F3 milestone lokal → F6 pembuktian hosting dan gladi**. Sasaran latency kapasitas belum lolos pada server lokal single-worker; jangan menandai F6 selesai.
- Push source kedua repo diizinkan pengguna pada 28 Oktober 2026. Implementasi frontend `0839517bf3c8f4bd4620af6286c73e6168196851` dan API `191ab89ae0ab48483422013f11475400b61e3c0f` sudah cocok dengan remote. Catatan ini diperbarui lewat commit dokumentasi sesudah rilis source. Workflow API pada `main` otomatis deploy FTP tetapi tidak bermigrasi. Periksa status CI/deploy terpisah dari source parity; jangan mengaktifkan Tournament atau menyatakan siap lomba hanya karena push berhasil.
- Rencana penuh tetap meliputi peserta tanpa akun, Tournament acak tanpa pengulangan, akses terkunci/terjadwal, dan Misi Arcade. Selesai Tournament bukan selesai seluruh roadmap.

## Kebutuhan pengguna yang sudah jelas

1. Ibu waka kesiswaan menyiapkan **150 soal** untuk lomba Sumpah Pemuda.
2. Ada **18 kelas**, masing-masing mengirim **3 perwakilan siswa**: total **54 peserta**.
3. **54 siswa menjawab sendiri**, dengan peringkat individual. Kelas asal dicatat untuk roster/rekap. Formatnya bukan 18 tim.
4. Seluruh ide harus tercatat agar dapat dilanjutkan saat pindah chat, termasuk Misi sesudah Tournament.
5. Bahan soal sudah ada dalam Word/PDF. Pengguna memilih konversi melalui AI di luar aplikasi mengikuti template resmi, lalu mengimpor Excel ke UtiPlay; guru perlu tombol unduh template dari aplikasi untuk penggunaan berikutnya.
6. Pada klarifikasi 28 Oktober, siswa memakai **internet masing-masing**. Jam mulai belum pasti karena rundown dapat molor: panitia memulai secara manual; gladi harus mencakup seluler lambat/putus.

## Target dan kemampuan sekarang

| Hal | Source lokal sekarang | Bukti / batas |
|---|---|---|
| Soal | Resource baru maksimal 500; paket Arcade lama tetap 50 | API 150/500 dan penolakan 501 teruji. 150 `.xlsx` melalui browser lulus. Pengukuran authoring 500 di perangkat nyata masih terbuka. |
| Konten acara | Template/tombol unduh, `.xlsx`/CSV, preview dan validasi tersedia | Baru data sintetis. File 150 soal asli belum dilampirkan; Word/PDF/OCR native masih backlog. |
| Gambar PG | Ilustrasi jelas, unggah manual/batch dengan pemetaan nama file, private media | PNG/JPG/WebP 750 KB, 4096 px/sisi, 25 MB/bank, 100 MB staged/akun. Tidak mengubah Tebak Gambar lama. |
| Babak | Pool acak disimpan, ledger unik, undian dan kontrol server | 150 → 7×20+10 tanpa pengulangan lulus tes API. Cadangan seri terpisah dan mengurangi pool utama. |
| Peserta live | Jalur Tournament baru target konfigurasi 60, flag mati | 54/60 sesi HTTP menjawab benar tanpa kehilangan data; p95 jawaban lokal masih gagal. Batas room lama tetap default 30. |
| Guest | Join tanpa akun, roster-code, sesi+nonce, kesiapan, rejoin/recovery | Browser kode peserta dan sesi biasa lulus. Pemulihan lintas perangkat khusus roster; peringkat/rekap mempertahankan siswa yang menunggu pemulihan. |
| Hasil | Skor +100/0, seri terpisah, koreksi global, final/amend, CSV | Jawaban asli dan log tindakan tersimpan. Arsip otomatis per revisi/UI audit lengkap belum dibuat. |
| Misi dan jadwal | Belum dibuat | F4, F5A, F5B tetap wajib pada roadmap penuh. |

Angka konfigurasi bukan hasil acceptance hosting. Source baru ini belum aktif di produksi dan bank belum terhubung ke seluruh mode Arcade lama.

## Pelacak fase

| Fase | Status | Bukti / next action |
|---|---|---|
| Dokumentasi awal | PRD dan checkpoint disusun | Dokumen utama, indeks README/PRD terkait, penunjuk AGENTS kedua repo. |
| F0 kontrak | Baseline teknis dibuat; operasional/retensi belum lengkap | Schema/constraint, serialization, version/idempotency, sesi, kuota, timer server dan fixture tersedia. Tata tertib, retensi/pembersihan, hosting dan konten asli perlu finalisasi. |
| F1 Bank Soal 500/editor | Milestone lokal tersedia | Unduh template, impor `.xlsx`/CSV, defaults guru, preview/replace/undo, daftar paged 50, PG/BS+gambar, publish immutable. Terbuka: benchmark authoring 500, pemulihan draf lokal, integrasi bank ke mode lain. |
| F2 guest/roster/akses manual | Milestone lokal tersedia | Nonce sesi, kode hash, roster 18×3, siap/check-in, tutup pendaftaran saat mulai, rejoin dan rotasi kode. Login peserta yang tertaut akun, penguncian manual terpisah dari start, kebijakan akses gabungan belum lengkap. |
| F3 Live Tournament | Milestone lokal tersedia; belum seluruh acceptance PRD | Babak/pool/ledger, timer, pause, skor, seri, koreksi, provisional/final/amend, CSV dan proyektor tersedia. Terbuka: alur latihan khusus, arsip immutable hasil per revisi, UI audit/rincian lengkap, incident replacement flow. |
| F4 akses terjadwal | Belum dimulai | UTC/WITA, syarat gabungan, konten terkunci, batas masuk/selesai. Tetap wajib setelah milestone Tournament. |
| F5A Misi kuis | Belum dimulai | Threshold, progres akun/versi, attempts/retry, rekap; 16/20 membuka tahap 80%. |
| F5B Misi tipe Arcade lain | Belum dimulai | Rasio unit per soal, media, partials, bantuan dimatikan; matriks tipe lengkap. |
| F6 acceptance/rilis | Lokal fungsional lulus; kapasitas/rilis belum lolos | Metrics lokal di bawah. Hosting kandidat 30 menit aktif, dua room, 54 HP seluler, backup/deploy/migration/smoke belum dilakukan. |

## Kontrak baseline dan pekerjaan tersisa

- [x] Baca aturan/source kedua repo, pisahkan Bank dan Tournament dari kontrak mode lama.
- [x] Buat schema/constraint, endpoint role-safe, versi bank private, idempotency dan serializer tanpa kunci masa depan.
- [x] Terapkan credential roster/guest, timer/skor server, undian ledger dan laporan individual.
- [x] Buat fixture sintetis, tes batas bank, 54 individu dan uji protokol 54/60 sesi; tetap bedakan dengan perangkat/hosting.
- [x] Terapkan jalur Excel/PG ilustrasi dari PRD 1.2; template Petunjuk sudah mengikuti UI aktual.
- [ ] Lengkapi retensi, latihan khusus, arsip per revisi, UI audit dan incident flow; tetapkan ruang lingkup rilis minimum secara eksplisit.
- [ ] Uji latency pada worker/database hosting kandidat; jangan melonggarkan sasaran supaya benchmark lokal terlihat lulus.
- [ ] Gladi di lokasi dengan 54 HP dan koneksi seluler; siapkan rundown, kunci/soal asli, roster serta cadangan.
- [x] Izin pengguna dan push source frontend/API dalam kondisi default nonaktif.
- [ ] Backup, verifikasi deployment, migrasi produksi, smoke dan aktivasi flag setelah gate hosting/gladi terpenuhi.

## Keputusan operasional yang masih dibutuhkan

- Jam/tempat dan durasi lomba belum pasti. Internet masing-masing siswa sudah dikonfirmasi; mulai manual diprioritaskan.
- File Word/PDF aktual dan tipe isi 150 soal; jumlah babak, waktu/soal, jumlah cadangan dan juara. Konversi AI mengikuti template; jumlah/pasangan kunci/gambar tetap ditinjau.
- Finalisasi pemakaian kode peserta untuk lomba resmi; rekomendasi PRD adalah roster-code tanpa pembuatan akun.
- Verifikasi environment/hosting yang akan dipakai. Default 30 bukan bukti jumlah maksimal atau kapasitas terukur.
- Tata tertib final, pemakaian proyektor, jendela sanggah, serta pembagian cadangan untuk gangguan/seri. Rekomendasi nilai belum merupakan persetujuan panitia.

## Bukti milestone implementasi — 28 Oktober 2026

- Frontend: lint, typecheck aplikasi/E2E, 214 unit test, dan build produksi lulus. Build masih memberi peringatan chunk Phaser besar yang sudah ada.
- API: suite penuh terbaru **464 lulus / 6992 assertions**. Tes Tournament terarah **12 lulus / 128 assertions**. Formatter Pint lulus.
- Browser nyata dengan API/SQLite terisolasi: empat tes baru lulus (impor 150 `.xlsx`, gambar batch+manual yang benar-benar termuat, simpan/publish; dua siswa tanpa akun, pause/offline/refresh/final/CSV; proyektor aman; roster/kode lewat UI). Satu tes tambahan PIN `T` dari landing lulus tanpa pengalihan login. Layar 390×844 dan 844×390 tidak membuat halaman bermain melewati viewport. Pengujian gabungan sebelumnya 29 lulus, 29 dilewati karena fixture lama tidak diaktifkan; bagian yang dilewati **bukan** bukti regresi browser seluruh mode lama. Invariants mode lama tercakup suite API. Launcher fixture PowerShell sudah dijalankan dan empat tes diulang menggunakan metadata yang dibuat launcher.
- Media API: akses sebelum soal, gambar berbeda, sesi lain, dan setelah acara ditolak; gambar current hanya tersedia bagi sesi yang berhak. Nested route binding yang memicu 500 sudah diperbaiki. Perubahan kesiapan tidak lagi membatalkan kontrol guru (`control_sequence` terpisah).
- Rekap mempertahankan peserta yang telah menjawab tetapi belum rejoin setelah rotasi kode; roster yang tidak pernah hadir tidak dihitung sebagai pemain. CSV membedakan akses dicabut dan menetralisir formula spreadsheet pada nama/kelas.
- Uji protokol **lokal singkat** 54/60 sesi, satu IP, dua babak dan cache database persisten: tidak ada error HTTP/hilang jawaban/skor salah. Dengan OPCache, p95 jawaban 54 = **1826 ms**, 60 = **2801 ms**. Setelah mengurangi serialisasi daftar peserta saat menjawab, 54 = **1682 ms**; p95 transisi = **1285 ms**. **Gate p95 jawaban ≤1000 ms gagal.** Jangan menjalankan ulang tanpa perubahan/perluasan bukti yang beralasan.
- Raw metrics: [54 awal OPCache](evidence/2026-10-28/capacity-local-54-opcache.json), [60 OPCache](evidence/2026-10-28/capacity-local-60-opcache.json), [54 optimasi](evidence/2026-10-28/capacity-local-54-optimized.json). Windows PHP 8.4.21 single-worker + SQLite, cache database; bukan hosting MySQL atau 54 HP. Tanpa OPCache, p95 jawaban 54 mencapai 11686 ms. Tes berlangsung singkat; polling berkelanjutan dilakukan setelah dua babak, belum 30 menit aktif atau dua room. CPU/memori/query detail belum diprofilkan; mesin juga menjalankan alat pengembangan.
- `read-excel-file` dipin **9.2.0** dengan pemeriksaan ZIP/formula/media dan batas ukuran tambahan. Distribusi 9.3.x yang dicoba gagal pada workbook tanpa shared strings; 9.2.0 dan browser impor aktual lulus. Rujukan bug upstream: [issue 124](https://github.com/catamphetamine/read-excel-file/issues/124). `fflate` dipin 0.8.3. Audit npm masih melaporkan enam temuan pada tooling yang sudah ada; upgrade tooling lintas scope belum dilakukan.
- Template format 1.0 diperbarui dengan artifact tool; tiga sheet dan struktur/validasi diverifikasi ulang memakai pembaca XLSX independen. Salinan docs/public identik; Petunjuk dirender dan diperiksa. Belum diuji melalui Excel native.
- Bukti visual: [editor Bank Soal](evidence/2026-10-28/bank-desktop.png), [preview impor](evidence/2026-10-28/import-preview.png), [pertanyaan portrait](evidence/2026-10-28/question-portrait.png), [pertanyaan landscape](evidence/2026-10-28/question-landscape.png). Pemeriksaan 43 tautan lokal dokumen dan `git diff --check` lulus; empat tautan gambar tambahan mengarah ke salinan bukti yang tersimpan.
- Status implementasi saat pengujian: source lokal, dua migrasi pada fixture testing; flag default mati. Setelah pengguna mengizinkan push, source dikirim seperti catatan rilis di bawah. Migrasi produksi, aktivasi, dan gladi tetap belum dilakukan. Lanjutkan dari [runbook](TOURNAMENT-URGENT-RUNBOOK.md), lalu F4/F5 tetap terbuka.

## Rilis source — 28 Oktober 2026

- Otorisasi: pengguna menjawab **“push kak”** atas usulan mengirim frontend/API dengan Tournament tetap nonaktif.
- API: `191ab89ae0ab48483422013f11475400b61e3c0f`, `feat(tournament): add private question banks and hosted competition runtime`; push `origin/main` dan kesamaan SHA lokal/remote terverifikasi, worktree API bersih.
- Frontend: `0839517bf3c8f4bd4620af6286c73e6168196851`, `feat(tournament): add Excel question bank studio and live arena`, mencakup source teruji, template resmi, PRD/checkpoint/runbook, dan bukti lokal. Push `origin/main`, SHA lokal/remote, dan worktree bersih sudah terverifikasi sebelum pembaruan dokumentasi ini.
- [Workflow API untuk commit ini](https://github.com/hashiramauti2/api-utiplay/actions/runs/40609652229) **completed / success**, termasuk tes, deploy FTP, dan health check. Pemeriksaan langsung `GET https://api-utiplay.utiverse.app/api/health` juga mengembalikan `status=ok`.
- [Deployment Vercel frontend implementasi](https://vercel.com/hashiramauti2s-projects/uti-play/9YcY5qAjg55vUzs6LNcoUoXRvQZi) **success**, environment Production, untuk commit `0839517`. URL deployment otomatis dilindungi login Vercel; smoke memakai domain produksi `https://play.utiverse.app` (HTTP 200, root aplikasi UtiPlay terdeteksi). File `/templates/template-impor-soal-utiplay-v1.xlsx` pada domain produksi HTTP 200 dan SHA-256 sama dengan template lokal.
- Pemeriksaan langsung `GET /api/v1/utiplay/tournaments/capabilities` di API produksi mengonfirmasi **`enabled=false`**, target kapasitas konfigurasi 60, bank limit 500. Angka itu tidak membuktikan kapasitas lomba atau migrasi sudah dijalankan.
- Default `UTIPLAY_TOURNAMENT_ENABLED=false`; tidak ada perubahan `.env` produksi atau eksekusi migrasi produksi pada langkah push. Source push dan workflow deploy tidak membuktikan kesiapan lomba 54 HP.

Bagian riwayat berikut mencatat kondisi pada revisi dokumen sebelumnya; status aktif berada di atas.

## Penyempurnaan PRD 1.2 — 28 Oktober 2026

- Kebutuhan editor diperjelas berdasarkan bahan Word/PDF yang telah tersedia dan pilihan pengguna untuk mengonversi lewat AI ke Excel.
- F1 memprioritaskan **Unduh Template Excel → Impor Excel → validasi/preview → commit draf**. Unduh tersedia dari Studio sebelum ada bank, editor soal, serta wizard. Importer Word/PDF/OCR di aplikasi tetap backlog.
- Kontrak format template 1.0 mempunyai 14 kolom, kunci A–D/BS, sheet Soal yang dipilih secara eksplisit, baris persiapan kosong, pengaturan metadata massal, revisi/idempotency, batas 500, dan aturan replace draf.
- PG baru menerima ilustrasi gambar opsional yang jelas; batch gambar dipetakan lewat nama file. Tebak Gambar lama dengan blur/clue tidak diganti diam-diam.
- File persiapan [template-impor-soal-utiplay-v1.xlsx](templates/template-impor-soal-utiplay-v1.xlsx) dibuat: 150 baris input kosong, contoh terpisah, petunjuk, pilihan kunci/kesulitan/tipe, validasi waktu dan penanda wajib kosong. Ini belum implementasi tombol unduh atau importer aplikasi.
- Acceptance IMPORT-01/02/03, IMAGE-01, TEMPLATE-01, dan SOURCE-01 ditambahkan; belum dijalankan sebagai tes fitur aplikasi.
- QA file template lulus: 3 sheet, 14 header, 150 baris soal kosong, 4 validasi, 2 conditional format, freeze pane C2, tidak ada formula aktif, dan salinan repository identik. Empat render mencakup semua sheet dan seluruh kolom contoh; tampilan diperiksa secara visual. File dibuka ulang dengan pembaca XLSX independen; belum diuji melalui Microsoft Excel native atau importer aplikasi.
- QA dokumentasi v1.2 lulus: 5 dokumen, 35 tautan lokal valid, whitespace/encoding, cakupan Excel/gambar dan keberlanjutan roadmap, serta `git diff --check`. Status runtime, kapasitas, database dan deployment tetap belum berubah; belum commit/push.

## Penyempurnaan PRD 1.1 — 28 Oktober 2026

Pengguna meminta penilaian dan tambahan penting untuk kebutuhan lomba. Tambahan dirangkai ke fase yang sudah ada, tanpa mengganti 54 peserta individual atau menghilangkan Misi:

- Peninjauan soal/kunci/kisi-kisi oleh guru dan konfirmasi per versi bank.
- Tata tertib/rundown dibekukan sebelum mulai; scoring berbasis ketepatan dan kebijakan seri diperjelas.
- Check-in serta kesiapan 18 kelas × 3 siswa, pemeriksaan perangkat, dan simulasi 3–5 soal contoh yang terpisah dari 150 soal resmi.
- Pemantauan panitia dan layar proyektor baca saja jika digunakan; kunci/credential/distribusi jawaban aktif tidak ditampilkan.
- Prosedur gangguan individu/luas, pengganti dari soal belum terpakai, dan bukti penerimaan server; tidak mengklaim dukungan menjawab offline.
- Sanggah, koreksi kunci/pembatalan menyeluruh, hasil sementara/final, dan amandemen berversi dengan audit.
- Acceptance REVIEW/READY/PRACTICE/DISPLAY/INCIDENT/FINAL ditambahkan; belum dijalankan sebagai tes fitur.

Keputusan teknis/operasional dibekukan F0; authoring di F1, kesiapan di F2, alur Tournament dan hasil di F3, serta gladi di F6. Semua tetap belum diimplementasikan.

Verifikasi revisi 1.1 lulus: 5 dokumen Markdown, 33 tautan lokal valid, kebersihan whitespace/encoding, kelengkapan bagian/acceptance baru, dan keberlanjutan skenario 54 siswa serta F5A/F5B. `git diff --check` frontend lulus. Perubahan revisi ini hanya pada PRD dan checkpoint, belum commit/push; tidak ada tes fitur, uji beban, atau deployment yang diklaim.

## Verifikasi dokumentasi awal

- Pemeriksaan dokumentasi lokal lulus: 5 dokumen frontend, 33 tautan Markdown lokal valid, tidak ada trailing whitespace atau karakter pengganti encoding. `git diff --check` kedua repo lulus; Git hanya memberi pemberitahuan normalisasi LF/CRLF pada dua dokumen lama.
- Angka kapasitas, empat kebutuhan, fase Misi, dan koreksi 18 kelas × 3 peserta individual telah dicocokkan pada PRD, tracker, dan penunjuk repository.
- Tidak ada tes runtime/beban, migrasi, atau verifikasi produksi dalam pekerjaan PRD ini.
- Status akhir dokumentasi awal: perubahan tersimpan lokal pada kedua repo, belum commit/push. Dokumen lokal belum merupakan salinan remote; belum ada perubahan runtime/API/config/migration.

## Format pembaruan milestone

Setiap kelanjutan menambahkan tanggal, permintaan pengguna, fase, perubahan file/kontrak, hasil tes, commit jika ada, kapasitas yang benar-benar diukur, status deployment/migration/pilot, keterbatasan, serta next action. Hindari menyalin angka tes lama sebagai bukti build baru.

Checklist penutupan penuh:

- [ ] Empat kebutuhan produk mempunyai implementasi dan acceptance.
- [ ] F4 dan F5A/F5B tidak hilang setelah rilis lomba pertama.
- [ ] Data/paket/hasil/tautan mode lama tetap aman.
- [ ] Status lokal, remote, migrasi, deployment, dan gladi dibedakan.
- [ ] Fase aktif dan langkah berikutnya cukup jelas bagi chat baru.

## Prompt untuk melanjutkan di chat baru

> Lanjutkan roadmap UtiPlay dari `PRD-UTIPLAY-TOURNAMENT-MISSIONS-ACCESS.md` dan `docs/game-modes/TOURNAMENT-MISSIONS-CHECKPOINT.md`. Baca status aktual dan source kedua repo dahulu. Skenario Sumpah Pemuda: bank 150 soal, 18 kelas × 3 perwakilan = 54 siswa yang menjawab sendiri. Target bank baru 500, kebutuhan live 54 dan uji 60; belum berarti kapasitas itu aktif/terbukti. Kerjakan sesuai fase yang saya minta dan perbarui checkpoint. Roadmap penuh juga mencakup guest, penguncian/jadwal, dan Misi Arcade sesudah Tournament.
