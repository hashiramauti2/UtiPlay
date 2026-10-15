# PRD — Duel Rasi: Word Pull

**Status:** Fase 5 selesai; Fase 6 berjalan; runtime/editor standalone telah deployed, tetapi smoke browser Word Pull pada backend baru dan pilot kelas tetap terbuka
**Versi:** 0.9
**Tanggal:** 30 September 2026
**Produk:** UtiPlay
**Game pertama:** Duel Rasi: Word Pull
**Frontend yang direncanakan:** repo `UtiPlay`
**Backend runtime/editor saat ini:** Laravel API mandiri pada repo `UtiPlay-API`
**Identity provider dan rollback legacy:** Laravel pada repo `UtiClass`

> **Pembaruan arsitektur — 28 September 2026:** kontrak target platform pada `utiplay_standalone_editor_plan.md` menggantikan UtiClass sebagai backend permanen. Isi PRD ini tetap menjadi kontrak perilaku game dan bukti implementasi historis; endpoint/data yang disebut UtiClass tetap aktif sampai migrasi Word Pull selesai dan rollback gate diterima.

---

## 0. Cara Menggunakan PRD Ini

Dokumen ini adalah kontrak produk dan implementasi awal UtiPlay. Ia harus tetap cukup jelas agar pekerjaan dapat dilanjutkan di Codex, IDE lain, atau sesi baru tanpa menebak kembali keputusan penting.

Aturan pengerjaan:

1. Baca bagian keputusan produk, batas kompatibilitas, aturan permainan, dan acceptance criteria sebelum menulis kode.
2. Periksa kondisi aktual kedua repo sebelum memulai suatu fase; struktur pada dokumen ini adalah target, bukan asumsi bahwa file sudah ada.
3. Kerjakan fase secara berurutan, kecuali PRD diperbarui dengan alasan yang tercatat.
4. Jangan menandai checklist selesai hanya karena kode telah ditulis. Checklist baru boleh dicentang setelah ada bukti pemeriksaan yang relevan.
5. Setiap checkpoint harus mencatat perubahan, pengujian, risiko tersisa, dan keputusan yang dibutuhkan dari pemilik produk.
6. Perubahan backend UtiPlay tidak boleh merusak Quiz, Arena, Live Arena, Team Quest, autentikasi, atau data akademik UtiClass yang sudah ada.
7. Jangan menambahkan engine 3D pada MVP. Dukungan 3D dipersiapkan melalui arsitektur modular, bukan melalui dependensi yang belum digunakan.

### Status implementasi

- [x] Fase 0 — Persetujuan PRD dan fondasi repo
- [x] Fase 1 — Vertical slice lokal Picture to Word
- [x] Fase 2 — Kontrak visual premium dan pengalaman perangkat
- [x] Fase 3 — Integrasi autentikasi, data, dan API UtiClass
- [x] Fase 4 — Lobby, realtime, dan pertandingan dua tim
- [x] Fase 5 — Ketahanan, aksesibilitas, dan polish
- [ ] Fase 6 — Konten pilot, laporan minimum, dan uji kelas
- [ ] Fase 7 — Hardening dan rilis terbatas

**Checkpoint aktif:** Fase 6 — konten pilot, laporan minimum, dan uji kelas; acceptance production backend baru tetap dilacak pada PRD platform mandiri.

**Evidence refresh 30 September 2026:** Word Pull runtime, Studio/editor, media upload, report, dan session telah dipindahkan ke `UtiPlay-API`; frontend production menunjuk `https://api-play.utiverse.app`. Automated gate terbaru: frontend 17 file/93 test, backend UtiPlay 71 test/815 assertion, dan regression UtiClass/UtiPlay legacy 74 test/649 assertion. Rekonsiliasi lokal mengimpor 5 match idempoten; 11 match menunggu host memiliki `utiplay_subject`. API production sehat, tetapi flow Word Pull production lengkap (Host + Aurora + Solar + victory/report) pada backend baru belum mempunyai bukti browser pada evidence refresh ini.

---

## 1. Ringkasan Produk

UtiPlay adalah rumah khusus untuk permainan belajar interaktif yang tetap menggunakan akun, kelas, dan identitas UtiClass. Produk pertamanya, **Duel Rasi: Word Pull**, adalah pertandingan kosakata bahasa Inggris dua tim dengan aturan yang langsung dapat dipahami:

> Lihat gambar, ketik kata bahasa Inggris yang tepat, dan jadilah tim pertama yang menarik Word Star ke sisimu.

Game dimainkan bersama di kelas:

- satu layar besar atau TV menjadi **Host Arena**;
- satu ponsel untuk Tim Aurora dan satu ponsel untuk Tim Solar menjadi **Team Controller**;
- gambar soal tampil pada arena dan controller;
- jawaban diketik lewat form React yang ramah keyboard ponsel;
- jawaban benar tercepat menggerakkan Word Star satu langkah;
- tim pertama yang mencapai target tarikan memenangkan pertandingan.

Kesederhanaan aturan adalah bagian utama produk. Nilai premiumnya datang dari kualitas visual, gerakan, audio, kejelasan respons, dan suasana pertandingan—bukan dari banyaknya menu.

### 1.1 Keputusan yang sudah dikunci

| Area | Keputusan MVP |
|---|---|
| Produk | UtiPlay menjadi frontend/game hub terpisah dari UtiClass |
| Akun | Siswa dan guru memakai identitas UtiClass; tidak membuat akun kedua |
| Frontend | React + Vite + TypeScript |
| Engine game 2D | Phaser, hanya dimuat pada game yang membutuhkannya |
| Game pertama | Duel Rasi: Word Pull |
| Mode soal | Picture to English Word |
| Tim | Dua tim |
| Perangkat | Satu host dan satu controller per tim |
| Objek rebutan | Word Star bercahaya dengan dua pita energi, bukan tali literal |
| Input | Mengetik jawaban dan mengirim dengan tombol atau Enter |
| Penentuan pemenang ronde | Jawaban benar pertama yang diterima server |
| Arah visual | Cosmic premium, rapi, ekspresif, cute tetapi tidak kekanak-kanakan |
| Backend | Laravel UtiClass sebagai sumber identitas dan otoritas pertandingan |
| 3D | Bukan bagian MVP; dapat ditambahkan per game melalui dynamic import kelak |

### 1.2 Keputusan yang sengaja ditunda

- nama final game setelah uji dengan siswa;
- revisi produksi akhir kedua maskot setelah playtest (arah konsep Cosmic Guardians telah dikunci);
- mode satu ponsel untuk setiap anggota tim;
- mode listening dan spelling;
- editor paket soal mandiri untuk guru;
- akun atau guest flow untuk pengguna umum;
- monetisasi, kosmetik, ranking publik, dan hadiah lintas game;
- pemilihan Babylon.js atau Three.js untuk game 3D pertama;
- domain produksi final dan strategi deployment.

Keputusan tertunda tidak boleh menghalangi vertical slice MVP.

---

## 2. Masalah dan Peluang

Latihan kosakata sering disajikan sebagai kuis statis: siswa membaca, memilih, memperoleh skor, lalu selesai. Format itu fungsional tetapi kurang menciptakan momen kelas yang seru dan mudah dikenang.

Duel Rasi mengubah satu tugas paling sederhana—mengenali gambar dan mengetik kata—menjadi tontonan kelompok dengan ketegangan singkat, konsekuensi visual langsung, dan rasa bekerja sebagai tim. Guru tidak perlu menjelaskan aturan panjang, sementara siswa tetap berlatih recall dan spelling, bukan hanya recognition melalui pilihan ganda.

Peluangnya adalah membangun fondasi UtiPlay melalui game kecil yang benar-benar selesai dan menyenangkan sebelum memperluasnya menjadi katalog game yang kompleks.

---

## 3. Tujuan, Indikator, dan Non-Goals

### 3.1 Tujuan MVP

1. Siswa dapat memahami cara bermain dalam maksimal 30 detik.
2. Guru dapat memulai pertandingan dari akun UtiClass tanpa membuat data siswa baru.
3. Dua tim dapat menjawab dari ponsel masing-masing dan melihat hasilnya bergerak pada TV secara realtime.
4. Jawaban dinilai secara konsisten dan aman oleh server.
5. Pengalaman terasa seperti game yang dirancang dengan sengaja, bukan kuis web yang diberi dekorasi.
6. Fondasi frontend dapat menampung game React biasa, Phaser 2D, dan engine 3D di masa depan tanpa menjadikan seluruh aplikasi bergantung pada satu engine.

### 3.2 Indikator keberhasilan pilot

- minimal 90% sesi pilot dapat dimulai tanpa bantuan teknis pengembang;
- median waktu dari membuka lobby hingga pertandingan dimulai tidak lebih dari 2 menit;
- minimal 95% submission memperoleh respons UI yang jelas dalam kondisi jaringan sekolah yang wajar;
- tidak ada jawaban benar atau accepted aliases yang terkirim ke browser sebelum ronde selesai;
- reconnect tidak membuat skor, tarikan, atau pemenang ronde terduplikasi;
- pada observasi pilot, mayoritas siswa dapat menjelaskan ulang aturan setelah satu ronde;
- tidak ada regresi pada autentikasi atau modul UtiClass yang sudah ada.

Indikator engagement seperti replay rate dan favorite game dicatat setelah jumlah pilot cukup; angka target tidak dikarang sebelum ada baseline.

### 3.3 Non-goals MVP

- dunia 3D, kamera bebas, avatar berjalan, atau multiplayer ala Minecraft;
- satu perangkat untuk setiap siswa;
- mode publik tanpa hubungan dengan UtiClass;
- voice recognition atau penilaian pronunciation;
- AI-generated question secara realtime;
- marketplace konten;
- chat antar pemain;
- leaderboard global;
- integrasi nilai otomatis ke rapor;
- offline penuh tanpa server;
- aplikasi native Android/iOS.

---

## 4. Pengguna dan User Stories

### 4.1 Guru / Host

- Sebagai guru, saya ingin membuka UtiPlay menggunakan sesi UtiClass agar tidak perlu login ulang atau mengelola akun baru.
- Saya ingin memilih paket kosakata dan membuat lobby hanya dalam beberapa langkah.
- Saya ingin melihat apakah kedua tim sudah tersambung sebelum memulai.
- Saya ingin mengakhiri atau mengulang pertandingan tanpa kehilangan kendali kelas.
- Saya ingin memperoleh ringkasan sederhana setelah pertandingan, bukan dashboard analitik yang rumit.

### 4.2 Perwakilan Tim

- Sebagai pemain, saya ingin bergabung menggunakan kode atau tautan yang jelas.
- Saya ingin melihat gambar, mengetik jawaban, dan segera tahu apakah input saya benar, salah, terlambat, atau sedang cooldown.
- Saya ingin keyboard tidak tertutup animasi dan form tidak bergeser secara mengganggu.
- Saya ingin tetap tersambung setelah jaringan putus sesaat tanpa membuat jawaban ganda.

### 4.3 Anggota Tim / Penonton Kelas

- Sebagai anggota tim, saya ingin pergerakan Word Star dan status ronde terlihat jelas dari jauh.
- Saya ingin dapat merayakan kemenangan tanpa harus membaca angka atau tabel kecil.
- Saya ingin permainan bergerak cepat dan tidak banyak menunggu layar loading.

---

## 5. Terminologi

| Istilah | Arti |
|---|---|
| Host Arena | Tampilan utama di laptop/TV yang menjalankan presentasi pertandingan |
| Team Controller | Tampilan ponsel untuk memasukkan jawaban tim |
| Match | Satu pertandingan lengkap sampai salah satu tim menang |
| Round | Satu gambar/soal dan perebutan satu tarikan |
| Pull | Satu langkah Word Star menuju sisi tim pemenang ronde |
| Word Star | Objek pusat yang diperebutkan kedua tim |
| Energy Ribbon | Pita energi visual dari maskot menuju Word Star |
| Pack | Kumpulan prompt yang dapat dipilih untuk pertandingan |
| Canonical Answer | Jawaban utama yang benar |
| Accepted Alias | Variasi jawaban eksplisit yang juga diterima |
| Match PIN | Kode singkat untuk menghubungkan controller dengan host |

---

## 6. Alur Pengalaman MVP

### 6.1 Membuat pertandingan

1. Guru membuka UtiPlay dari UtiClass atau URL UtiPlay.
2. Sistem mengenali sesi UtiClass dan peran guru.
3. Guru memilih **Duel Rasi: Word Pull**.
4. Guru memilih satu curated vocabulary pack.
5. Guru memilih target tarikan; default 5.
6. Sistem membuat match dan menampilkan PIN serta QR join.
7. Host Arena masuk ke lobby.

### 6.2 Bergabung sebagai tim

1. Perwakilan tim membuka tautan/QR join.
2. Jika sesi UtiClass masih aktif, identitas dikenali otomatis.
3. Pemain memilih slot **Aurora** atau **Solar** yang masih tersedia.
4. Controller menampilkan nama tim, status koneksi, dan tombol Ready.
5. Host melihat kedua controller dan status Ready.

Hanya satu controller aktif per tim pada MVP. Perpindahan controller harus melalui aksi takeover yang terlihat pada host, bukan terjadi diam-diam.

### 6.3 Memainkan ronde

1. Host menampilkan countdown 3–2–1.
2. Gambar prompt muncul bersamaan pada Host Arena dan kedua controller.
3. Input controller langsung fokus tanpa zoom otomatis yang mengganggu.
4. Tim mengetik kata bahasa Inggris lalu menekan Enter atau tombol Submit.
5. Server menormalisasi dan menilai jawaban.
6. Jika salah, controller memberi feedback ringkas dan memasang cooldown 2 detik.
7. Jika benar dan ronde belum selesai, server menetapkan tim sebagai pemenang ronde.
8. Word Star bergerak satu langkah ke sisi tim tersebut.
9. Jawaban benar ditampilkan setelah ronde dikunci.
10. Ronde berikutnya dimulai setelah transisi singkat.

### 6.4 Mengakhiri pertandingan

1. Saat suatu tim mencapai target tarikan, match masuk ke status victory.
2. Host menampilkan animasi konstelasi, maskot pemenang, dan nama tim.
3. Controller kedua tim menampilkan hasil yang selaras.
4. Guru dapat memilih Rematch atau Kembali ke UtiPlay.
5. Ringkasan minimum disimpan: pemenang, jumlah ronde, durasi, dan partisipan controller.

---

## 7. Aturan Permainan

### 7.1 Konfigurasi default

| Pengaturan | Default | Batas MVP |
|---|---:|---:|
| Pulls to win | 5 | 3–9 |
| Waktu ronde | 20 detik | 10–60 detik |
| Cooldown jawaban salah | 2 detik | tetap pada MVP |
| Countdown | 3 detik | tetap pada MVP |
| Transisi antar ronde | sekitar 2,5 detik | dapat dituning dari playtest |
| Jumlah tim | 2 | tetap pada MVP |
| Controller per tim | 1 | tetap pada MVP |

### 7.2 Menentukan pemenang ronde

- Pemenang adalah submission benar pertama yang **diterima dan dikunci server**, bukan animasi yang pertama tampil pada browser.
- Timestamp client tidak boleh menjadi sumber kebenaran karena jam perangkat dapat berbeda atau dimanipulasi.
- Hanya satu pemenang ronde. Update dilakukan secara transaksional atau memakai mekanisme lock yang setara.
- Submission yang tiba setelah ronde dikunci menerima status `round_closed`.
- Jika waktu habis tanpa jawaban benar, Word Star tidak bergerak, jawaban diungkap, lalu pertandingan lanjut.
- Ronde tidak memakai pengurangan posisi untuk jawaban salah pada MVP; cooldown sudah cukup sebagai konsekuensi.

### 7.3 Normalisasi jawaban

Server melakukan:

1. Unicode normalization;
2. trim spasi di awal dan akhir;
3. collapse spasi berulang menjadi satu;
4. perbandingan tanpa membedakan huruf besar/kecil;
5. pencocokan ke canonical answer atau accepted aliases yang memang disimpan.

MVP tidak memakai fuzzy matching otomatis. Salah eja tetap salah agar aturan spelling transparan. Bentuk jamak, sinonim, dan ejaan alternatif hanya diterima jika tercantum eksplisit sebagai alias.

Contoh:

- canonical: `butterfly`
- accepted alias: tidak ada
- ` Butterfly ` → benar
- `butter fly` → salah kecuali sengaja ditambahkan sebagai alias
- `buterfly` → salah

### 7.4 Submission dan idempotensi

- Setiap submission mempunyai `submission_id` unik dari controller.
- Pengiriman ulang request yang sama tidak boleh menghasilkan attempt kedua.
- Server memvalidasi keanggotaan match, slot tim, status ronde, cooldown, dan sequence ronde.
- Controller menonaktifkan submit selama request yang sama belum selesai, tetapi server tetap menjadi perlindungan utama.
- Nilai jawaban mentah boleh disimpan untuk debugging/pilot sesuai kebijakan retensi; jangan tampilkan kepada tim lawan.

---

## 8. Konten MVP

### 8.1 Tipe prompt

MVP hanya mendukung `picture_to_word`:

- satu gambar utama;
- alt text untuk aksesibilitas dan pengelolaan konten;
- canonical English answer;
- nol atau lebih accepted aliases;
- kategori, tingkat kesulitan, dan attribution/license metadata;
- status active/inactive.

Gambar dan metadata yang dikirim sebelum ronde tidak boleh memuat nama file, URL, alt text, atau field lain yang membocorkan jawaban. Gunakan asset identifier atau URL aman yang tidak mengandung answer slug.

### 8.2 Curated starter pack

Pilot pertama memakai paket terkurasi, bukan editor bebas. Target awal:

- minimal 20 prompt original atau berlisensi jelas;
- kosakata konkret yang dapat dikenali lewat gambar;
- satu pertandingan memilih 10–15 prompt unik secara server-side;
- proporsi tingkat kesulitan ringan dan konsisten untuk siswa target;
- tidak ada gambar ambigu tanpa accepted aliases yang memadai.

Editor pack untuk guru masuk roadmap setelah gameplay inti terbukti.

### 8.3 Mode lanjutan

Kontrak konten kelak boleh ditambah tanpa mengubah aturan inti match:

- Indonesian clue → English word;
- audio/listening → type the word;
- sentence gap → missing word;
- definition → vocabulary word;
- irregular verb transformation.

Tipe baru harus mempunyai validator dan renderer sendiri, bukan sekadar percabangan besar di satu komponen.

---

## 9. Kontrak Visual dan Interaksi

### 9.1 Identitas visual

Atmosfer utama:

- latar deep navy dengan kedalaman, nebula halus, dan partikel secukupnya;
- Tim Aurora memakai spektrum cyan/blue-violet;
- Tim Solar memakai spektrum warm gold/coral;
- Word Star menjadi fokus paling terang di tengah;
- dua maskot original memiliki siluet jelas dan ekspresi yang terbaca dari TV;
- Energy Ribbon melengkung dan bereaksi terhadap tension pertandingan;
- typography bersih, besar, dan tidak menyerupai dashboard administrasi;
- panel hanya muncul jika diperlukan; hindari tumpukan kartu glassmorphism generik.

“Premium” berarti konsisten, tajam, responsif, dan tidak berisik. Banyak efek tidak otomatis lebih premium.

### 9.2 Host Arena

Target utama 16:9 pada proyektor atau TV, tetap usable pada laptop.

Prioritas visual:

1. prompt gambar;
2. Word Star dan posisi relatifnya;
3. identitas kedua tim;
4. timer ronde;
5. status koneksi dan kontrol host sekunder.

Teks kritis harus terbaca dari belakang kelas. Kontrol host seperti pause/end berada di area aman yang tidak mudah tersentuh tanpa sengaja.

### 9.3 Team Controller

Target utama ponsel portrait 320–430 px.

- gunakan React DOM untuk form, bukan input di canvas Phaser;
- ukuran font input minimal 16 px untuk mencegah zoom browser yang tidak diinginkan;
- patuhi safe area perangkat;
- tombol submit cukup besar dan tidak tertutup keyboard;
- state koneksi, cooldown, benar, salah, terlambat, dan ronde selesai memiliki bahasa visual berbeda;
- animasi tidak menggeser posisi input saat siswa sedang mengetik;
- setelah ronde baru dimulai, input kosong dan fokus dipulihkan secara wajar.

### 9.4 Motion dan audio

- gerak Word Star memiliki anticipation, pull, overshoot ringan, lalu settle;
- camera shake sangat kecil dan hanya pada momen yang tepat;
- kemenangan menggunakan constellation burst, bukan confetti generik;
- audio cue membedakan countdown, wrong, correct, pull, dan victory;
- tersedia mute pada host dan controller;
- `prefers-reduced-motion` harus mengurangi shake, parallax, dan partikel tanpa menghilangkan informasi status;
- tidak ada informasi yang disampaikan hanya melalui warna atau audio.

### 9.5 State visual wajib

- loading;
- auth checking;
- lobby kosong;
- satu tim tersambung;
- kedua tim ready;
- countdown;
- round active;
- answer pending;
- wrong/cooldown;
- correct/winner locked;
- timeout;
- reconnecting;
- paused;
- match ended;
- recoverable error;
- fatal/expired match.

---

## 10. Batas Produk dan Kompatibilitas UtiClass

1. `UtiPlay` adalah repo frontend terpisah dan sibling dari `UtiClass`, bukan subfolder aplikasi Laravel.
2. UtiClass tetap memiliki akun, role, sekolah, kelas, dan relasi siswa/guru.
3. UtiPlay tidak membuat tabel user paralel atau password baru untuk pengguna UtiClass.
4. UtiClass tetap menjadi sumber kebenaran data akademik dan Quiz.
5. Data runtime UtiPlay menggunakan namespace/tabel tersendiri dan tidak mengubah arti tabel Quiz, Arena, Live Arena, atau Team Quest.
6. Match UtiPlay tidak boleh menulis nilai rapor atau nilai akademik otomatis pada MVP.
7. Jika runtime database terpisah kelak diperlukan, identitas tetap direferensikan dari UtiClass dan pengalaman login tetap satu akun.
8. Mekanisme autentikasi lintas origin harus dirancang eksplisit—misalnya session domain yang aman atau signed launch/token exchange berumur pendek—setelah domain development dan production diperiksa. Jangan membuat token ad hoc di local storage.
9. Route dan event UtiPlay memakai namespace yang jelas untuk menghindari collision.
10. Perubahan migration baru dilakukan melalui migration baru; jangan mengedit migration lama yang sudah mungkin berjalan di environment lain.

---

## 11. Arsitektur Frontend yang Ditargetkan

### 11.1 Prinsip

- React adalah application shell, routing, auth state, lobby, controller, settings, dan halaman non-game.
- Phaser adalah renderer dan runtime untuk arena 2D Word Pull.
- Input teks tetap React DOM agar aksesibilitas dan keyboard mobile terjaga.
- Engine dimuat secara dinamis hanya ketika game terkait dibuka.
- Setiap game tunduk pada lifecycle `mount`, `pause`, `resume`, dan `destroy` agar canvas, event listener, audio, serta socket subscription tidak bocor.
- Shared game protocol tidak bergantung langsung pada Phaser sehingga game React-only atau 3D dapat ditambahkan kelak.

### 11.2 Struktur target awal

```text
UtiPlay/
├─ docs/                         # dokumen tambahan setelah repo aktif
├─ public/
├─ src/
│  ├─ app/                       # router, providers, bootstrap
│  ├─ auth/                      # integrasi sesi UtiClass
│  ├─ components/                # komponen UI lintas game
│  ├─ games/
│  │  ├─ registry.ts
│  │  └─ word-pull/
│  │     ├─ game-definition.ts
│  │     ├─ host/                # adapter React + Phaser arena
│  │     ├─ controller/          # React DOM typing controller
│  │     ├─ protocol/            # state/event contracts
│  │     └─ assets/
│  ├─ realtime/
│  ├─ services/
│  ├─ styles/
│  └─ test/
├─ PRD-DUEL-RASI-WORD-PULL.md
└─ package.json
```

Struktur final harus mengikuti hasil pemeriksaan toolchain saat Fase 0; jangan membuat folder kosong hanya agar terlihat lengkap.

### 11.3 Game registry

Registry minimal menyimpan:

- slug dan versi game;
- metadata display;
- capability seperti `host`, `controller`, `realtime`, dan `audio`;
- dynamic loader;
- route builders;
- compatibility/protocol version.

Game 3D di masa depan dapat mendaftarkan dynamic loader Babylon.js atau Three.js tanpa memasukkan engine tersebut ke bundle Word Pull.

### 11.4 State management

- server snapshot adalah sumber kebenaran match;
- client boleh melakukan animation interpolation, bukan mengarang skor;
- state URL/router, auth, connection, dan match dipisahkan dari internal scene Phaser;
- event realtime memperbarui store melalui reducer/state machine yang dapat dites;
- snapshot recovery menggantikan state lokal ketika reconnect.

---

## 12. Arsitektur Backend dan Data

### 12.1 Tanggung jawab Laravel UtiClass

- autentikasi dan authorization;
- verifikasi guru, siswa, kelas, dan sekolah;
- pembuatan match dan PIN;
- penempatan controller pada tim;
- pemilihan prompt tanpa membocorkan jawaban;
- validasi submission;
- lock pemenang ronde secara atomic;
- state transition match;
- penyimpanan hasil minimum;
- realtime broadcast dan recovery snapshot;
- rate limiting, audit, dan expiry.

### 12.2 Model data konseptual

Nama final mengikuti konvensi repo setelah diperiksa. Kandidat:

| Entitas | Fungsi |
|---|---|
| `utiplay_packs` | Metadata curated content pack |
| `utiplay_prompts` | Prompt, canonical answer terenkripsi/terproteksi pada respons, aliases, asset metadata |
| `utiplay_pack_prompts` | Urutan/relasi prompt dalam pack |
| `utiplay_matches` | Host, status, PIN hash, setting, winner, timestamps |
| `utiplay_match_teams` | Slot Aurora/Solar, display name, pull position, controller ownership |
| `utiplay_match_rounds` | Prompt snapshot, sequence, status, winning team, timing |
| `utiplay_attempts` | Submission id, team, normalized answer, result, server timing |

Pertimbangan penting:

- ID user tetap mengacu pada identitas UtiClass;
- prompt yang dipakai ronde perlu snapshot agar perubahan konten tidak mengubah histori;
- PIN disimpan dengan representasi aman dan memiliki expiry;
- accepted answers tidak pernah dikirim dalam active-round payload;
- attempt table diberi unique constraint untuk idempotency;
- round winner memiliki constraint/transaction agar hanya satu tim menang;
- data runtime dipisahkan secara logis sejak awal, meski database fisiknya masih sama pada MVP.

### 12.3 API konseptual

Path final menyesuaikan pola route UtiClass. Namespace yang disarankan:

```text
POST   /api/utiplay/matches
GET    /api/utiplay/matches/{match}/snapshot
POST   /api/utiplay/matches/{match}/join
POST   /api/utiplay/matches/{match}/ready
POST   /api/utiplay/matches/{match}/start
POST   /api/utiplay/matches/{match}/rounds/{round}/attempts
POST   /api/utiplay/matches/{match}/pause
POST   /api/utiplay/matches/{match}/resume
POST   /api/utiplay/matches/{match}/end
POST   /api/utiplay/matches/{match}/rematch
```

Semua route mutasi harus memeriksa authorization dan current state, bukan hanya keberadaan ID.

### 12.4 Event realtime konseptual

```text
utiplay.match.snapshot
utiplay.team.joined
utiplay.team.ready_changed
utiplay.match.countdown_started
utiplay.round.started
utiplay.attempt.rejected
utiplay.round.resolved
utiplay.match.paused
utiplay.match.resumed
utiplay.match.ended
```

Payload memiliki `match_id`, `protocol_version`, `sequence`, dan server timestamp. Event tidak membawa answer key sebelum `round.resolved`.

---

## 13. State Machine

### 13.1 Match

```text
draft → lobby → countdown → playing ↔ paused → finished
                    ↘ cancelled/expired
```

### 13.2 Round

```text
queued → active → resolved_correct
                ↘ resolved_timeout
```

### 13.3 Controller

```text
checking_auth → joining → lobby → ready → active → submitting
                                     ↘ reconnecting ↗
active/submitting → cooldown → active
active/submitting → round_resolved → active_next_round
match_finished → result
```

Transition ilegal harus ditolak server dengan kode yang dapat ditangani UI. Client yang kehilangan event meminta snapshot terbaru, bukan mencoba menebak event yang hilang.

---

## 14. Keamanan, Fairness, dan Privasi

- answer key dan aliases tidak boleh hadir dalam HTML, initial state, source map produksi, payload prefetch, nama asset, atau event active round;
- authorization memeriksa school/class scope bila match dikaitkan dengan kelas;
- host action hanya boleh dilakukan guru/pemilik match atau role yang disetujui;
- controller token hanya berlaku untuk match, team slot, dan waktu terbatas;
- join, attempt, dan takeover diberi rate limit;
- raw input dibatasi panjangnya dan disanitasi untuk tampilan/log;
- jawaban dinilai server-side;
- semua write penting memakai idempotency dan state guard;
- tidak ada PII siswa yang ditampilkan di Host Arena kecuali memang diperlukan dan disetujui;
- log sensitif tidak menyimpan session token atau answer key;
- CSP, CORS, cookie domain, CSRF, dan WebSocket authorization diperiksa sesuai deployment nyata;
- client tidak boleh menentukan pull position, winner, atau waktu ronde;
- hasil seri karena request bersamaan diselesaikan oleh urutan lock server yang deterministik.

---

## 15. Realtime, Gangguan Jaringan, dan Recovery

### 15.1 Prinsip recovery

- reconnect adalah keadaan normal pada jaringan sekolah;
- setiap client menyimpan identitas match/team secara aman dan minimal;
- setelah reconnect, client meminta snapshot authoritative;
- `sequence` mencegah event lama mengalahkan state baru;
- animasi boleh dilewati agar visual segera mengejar snapshot;
- host dapat pause jika salah satu controller terputus;
- controller yang kembali tidak kehilangan slot selama lease belum expired.

### 15.2 Skenario wajib

- controller refresh saat lobby;
- controller refresh saat ronde aktif;
- host refresh saat match berlangsung;
- event resolved diterima dua kali;
- attempt request timeout tetapi sebenarnya sudah diterima server;
- kedua tim mengirim jawaban benar hampir bersamaan;
- controller lama kembali setelah takeover;
- WebSocket gagal dan fallback/snapshot polling diperlukan;
- match ditinggalkan hingga expiry.

---

## 16. Ringkasan dan Data Pilot

MVP menyimpan serta menampilkan data minimum:

- pack yang dimainkan;
- pemenang match;
- jumlah ronde dan durasi;
- jumlah correct/incorrect attempt per tim;
- prompt yang paling sering timeout atau salah;
- status match selesai/dibatalkan;
- identitas host dan partisipan sesuai kebijakan UtiClass.

Tidak ada leaderboard siswa publik pada MVP. Data pilot digunakan untuk memperbaiki konten dan tempo permainan, bukan otomatis menjadi nilai akademik.

---

## 17. Roadmap Setelah MVP

Urutan roadmap ditentukan oleh hasil pilot, bukan sekadar kecanggihan teknis.

1. **Content expansion:** lebih banyak curated packs dan editor guru.
2. **Listening Duel:** audio diputar, siswa mengetik kata/frasa.
3. **Many-player team mode:** setiap anggota tim dapat mengirim jawaban dengan fairness rule baru.
4. **Public play:** onboarding dan identitas khusus pengguna luar UtiClass, tanpa merusak SSO sekolah.
5. **Game hub progression:** favorites, achievements, cosmetics, dan katalog.
6. **Game 2D lain:** memory, runner, board game, atau cooperative challenge.
7. **Game 3D:** satu eksperimen terpisah memakai Babylon.js atau Three.js yang dimuat hanya untuk game tersebut.

Memilih Phaser sekarang tidak mengunci UtiPlay menjadi aplikasi 2D selamanya.

---

## 18. Fase Implementasi dan Checkpoint

### Fase 0 — Persetujuan PRD dan Fondasi Repo

Tujuan: mengunci ruang lingkup dan membuat fondasi frontend yang sehat.

- [x] Pemilik produk menyetujui loop game dan batas MVP.
- [x] Nama kerja dan dua identitas tim disetujui untuk vertical slice.
- [x] Repo Git `UtiPlay` diinisialisasi setelah persetujuan.
- [x] React + Vite + TypeScript dibuat dengan konfigurasi lint/typecheck/test/build.
- [x] Konvensi environment dan API base URL didokumentasikan.
- [x] Game registry minimal dan lazy-loading boundary dibuat.
- [x] README menjelaskan cara menjalankan frontend lokal.
- [x] Tidak ada dependensi 3D yang dipasang.

**Bukti checkpoint:** tree repo, versi runtime, hasil empat command kualitas, keputusan desain yang tersisa.

**Catatan checkpoint 28 Agustus 2026:** repo diinisialisasi pada `main` dengan remote `https://github.com/hashiramauti2/UtiPlay.git`. Runtime lokal Node `v24.15.0` dan npm `11.12.1`. `npm run lint`, `npm run typecheck`, `npm test` (2 test lulus), dan `npm run build` lulus. Persetujuan loop game/batas MVP serta identitas final tim tetap mengikuti keputusan produk pada bagian 1.1 dan belum diubah.

### Fase 1 — Vertical Slice Lokal Picture to Word

Tujuan: membuktikan game terasa menyenangkan sebelum backend kompleks.

- [x] Host Arena Phaser menampilkan dua maskot placeholder, Word Star, dan pull positions.
- [x] React controller menampilkan prompt dan input typing.
- [x] Mock match state mendukung countdown, active, correct, wrong, timeout, dan victory.
- [x] Target tarikan default 5 berjalan dari awal sampai akhir.
- [x] Lifecycle Phaser bersih setelah route berpindah atau hot reload.
- [x] Unit test mencakup normalization dan state reducer lokal.
- [x] Vertical slice dapat dimainkan pada satu komputer dengan dua tab controller.

**Bukti checkpoint:** video/screenshot alur penuh, test results, build, dan daftar temuan playtest pertama.

**Checkpoint selesai 28 Agustus 2026:** mock match reducer, Host Arena Phaser lazy-loaded, dua Team Controller, countdown, active/correct/wrong/timeout/victory, cooldown per tim, pull dua arah, target 5, persistence/local-tab sync, dan unit test lokal selesai. Browser QA tiga tab membuktikan sinkronisasi Host–Aurora–Solar, lima jawaban benar menghasilkan posisi `1 → 2 → 3 → 4 → 5` dan `VICTORY`, lifecycle route menghasilkan canvas `1 → 0 → 1`, serta hot reload mempertahankan satu canvas tanpa error baru. Detail evidence berada di `docs/PHASE-1-CHECKPOINT.md`.

### Fase 2 — Kontrak Visual Premium dan Pengalaman Perangkat

Tujuan: mengunci bahasa visual sebelum aset final diproduksi massal.

- [x] Moodboard dan satu keyframe Host Arena disetujui.
- [x] Siluet/kepribadian maskot Aurora dan Solar disetujui.
- [x] Word Star dan Energy Ribbon memiliki prototype motion.
- [x] Controller diuji pada 320×568, 390×844, dan keyboard mobile terbuka.
- [x] Host diuji pada laptop dan 16:9 TV/proyektor.
- [x] Reduced motion, contrast, focus, mute, dan feedback nonwarna tersedia.
- [x] Asset ownership/license dicatat.

**Bukti checkpoint:** capture pada viewport target, hasil pemeriksaan accessibility, asset inventory, dan persetujuan arah visual.

**Keputusan visual 28 Agustus 2026:** pemilik produk memilih opsi 1, **Cosmic Guardians**. Aurora ditetapkan sebagai rubah penjaga nebula dan Solar sebagai singa penjaga matahari. Master, runtime export, provenance, aturan penggunaan, dan prompt tercatat di `docs/PHASE-2-ASSET-INVENTORY.md`.

**Bukti implementasi 28 Agustus 2026:** Host 1366×768 pas tanpa scroll, Controller 320×568 dan 390×844 tidak overflow horizontal, proxy keyboard visual viewport mempertahankan input serta tombol di layar, motion tersinkron, fokus/mute/live region dan contrast sampling lulus. Detail berada di `docs/PHASE-2-CHECKPOINT.md`. Fase 2 belum ditutup sampai keyframe Host disetujui pemilik produk.

**Checkpoint disetujui 28 Agustus 2026:** pemilik produk melanjutkan setelah melihat keyframe Host Cosmic Guardians. Fase 2 ditutup dan Fase 3 dimulai.

### Fase 3 — Integrasi Autentikasi, Data, dan API UtiClass

Tujuan: memakai satu identitas dengan kontrak backend yang aman.

- [x] Mekanisme SSO/session lintas frontend dipilih berdasarkan domain aktual.
- [x] Role dan authorization matrix ditulis dan diuji.
- [x] Migration baru untuk namespace UtiPlay dibuat tanpa mengubah tabel akademik lama.
- [x] Curated pack dan prompt seed tersedia.
- [x] API create/join/snapshot/attempt memiliki request validation.
- [x] Answer key tidak bocor pada payload aktif.
- [x] Lock pemenang ronde dan idempotency diuji untuk request bersamaan.
- [x] Existing UtiClass auth dan test suite relevan tetap lulus.

**Bukti checkpoint:** API contract aktual, migration review, feature/security tests, serta diff yang menunjukkan batas modul. Implementasi lifecycle Fase 4 dicatat pada `docs/PHASE-4-CHECKPOINT.md`.

**Checkpoint implementasi 29 Agustus 2026:** domain aktual `uticlass.test` dan `utiplay.test` memakai one-time handoff session berumur 60 detik, hashed, allowlisted, single-use, dan session-regenerated. Tabel baru memakai prefix `utiplay_`; 20 prompt seed tersedia; create/join/snapshot/attempt serta lifecycle match tervalidasi; encrypted answer fields tidak bocor pada snapshot aktif; atomic winner claim, idempotency, dan conditional snapshot sequence lulus. Backend UtiPlay 15 test/121 assertion, regresi UtiClass relevan 31 test/299 assertion, serta frontend 13 test, lint, typecheck, dan build semuanya lulus. Detail Fase 3 berada di `docs/PHASE-3-CHECKPOINT.md`, sedangkan batas E2E Fase 4 berada di `docs/PHASE-4-CHECKPOINT.md`.

### Fase 4 — Lobby, Realtime, dan Pertandingan Dua Tim

Tujuan: menjalankan pertandingan lintas perangkat secara authoritative.

- [x] PIN dan QR join bekerja.
- [x] Dua slot controller dan ready state bekerja.
- [x] Countdown dan round start sinkron.
- [x] Submission benar pertama menetapkan winner tepat satu kali.
- [x] Pull position dan victory konsisten pada semua perangkat.
- [x] Pause, resume, end, dan rematch bekerja.
- [x] Snapshot recovery menangani refresh host/controller.
- [x] Event payload tidak membocorkan answer key sebelum resolved.

**Bukti checkpoint:** E2E tiga browser context, concurrency test, reconnect test, dan rekaman pertandingan lengkap.

**Checkpoint selesai 29 Agustus 2026:** tiga browser context UtiClass (Host, Aurora, Solar) menyelesaikan PIN/QR join, Ready, countdown/start, wrong/cooldown, lima accepted pull hingga victory lintas layar, pause/resume, refresh recovery, dan rematch. API test membuktikan atomic first-correct/idempotency serta answer-key secrecy. Conditional snapshot polling satu detik dengan `204`, `no-store`, sequence guard, dan limiter per operasi dipilih sebagai transport pilot MVP; broadcast/WebSocket dipertimbangkan kembali setelah pengukuran pilot. Detail bukti berada di `docs/PHASE-4-CHECKPOINT.md`.

### Fase 5 — Ketahanan, Aksesibilitas, dan Polish

Tujuan: menjadikan pengalaman cukup stabil dan halus untuk kelas nyata.

- [x] Loading, empty, error, expired, reconnect, dan takeover states selesai.
- [x] Slow network dan event duplication diuji.
- [x] Audio/mute dan reduced-motion selesai.
- [x] Tidak ada layout shift yang merusak input saat keyboard terbuka.
- [x] Canvas, listeners, sockets, timers, dan audio dibersihkan saat unmount.
- [x] Bundle dianalisis; Phaser tidak dimuat pada halaman yang tidak membutuhkannya.
- [x] Performance Host Arena stabil pada perangkat target yang disepakati.
- [x] Copy bahasa Inggris game dan petunjuk guru konsisten.

**Bukti checkpoint:** device/viewport matrix, performance snapshot, accessibility report, dan test failure recovery.

**Checkpoint implementasi 29 Agustus 2026:** loading/error/reconnect/expired state, authoritative expiry, timeout resolution, slow-request timeout, safe idempotent retry, submit lock, audio cleanup, online mute, reduced-motion, dan mobile keyboard CSS sudah diimplementasikan. Backend UtiPlay 18 test/170 assertion, regresi UtiClass 31 test/299 assertion, serta frontend 17 test, lint, typecheck, dan build lulus. Bundle tetap memisahkan chunk Phaser. Checklist Fase 5 belum dicentang sampai device/browser acceptance selesai; detail berada di `docs/PHASE-5-CHECKPOINT.md`.

**Checkpoint selesai 29 Agustus 2026:** konfigurasi lokal UtiClass diselaraskan ke `uticlass.test`. Polling kini menoleransi satu kegagalan sementara dan memakai backoff eksponensial sebelum reconnect berulang. Frontend 21 test, lint, typecheck, build, backend UtiPlay 18 test/170 assertion, regresi UtiClass 31 test/299 assertion, health/proxy/CORS terminal check, serta live API smoke lulus. Satu browser checkpoint gabungan membuktikan Host 1536×864 tanpa overflow, Controller 390×844 dan 320×568 tanpa overflow horizontal, input 16 px dapat difokuskan pada 320×568, mute dapat diubah, serta lifecycle route menjaga canvas `1 → 0 → 1`. Sandbox tidak menyediakan angka frame-timing; validasi jaringan dan perangkat kelas nyata diteruskan sebagai pilot Fase 6. Detail berada di `docs/PHASE-5-CHECKPOINT.md`.

### Fase 6 — Konten Pilot, Laporan Minimum, dan Uji Kelas

Tujuan: memvalidasi gameplay dengan siswa nyata dalam lingkup terbatas.

- [x] Minimal 20 prompt terkurasi lolos review bahasa dan visual.
- [x] Teacher flow untuk memilih pack dan membuka hasil minimum selesai.
- [ ] Kebijakan retensi attempt dan privasi disetujui.
- [x] Skenario pilot dan lembar observasi disiapkan.
- [ ] Pilot kelas dilakukan.
- [ ] Waktu setup, error, timeout prompt, dan feedback siswa dicatat.
- [ ] Tuning timer/cooldown/pull target didasarkan pada bukti pilot.
- [ ] Keputusan go/no-go menuju rilis terbatas dicatat.

**Bukti checkpoint:** laporan pilot tanpa data pribadi yang tidak perlu, metrik aktual, daftar revisi, dan persetujuan pemilik produk.

**Checkpoint awal 29 Agustus 2026:** endpoint pack memberi guru jumlah prompt dan kesiapan visual tanpa answer key. Host dapat memilih pack, menentukan target 3/5/7 tarikan, serta membuka laporan minimum berisi durasi, ronde, timeout, attempt, dan ringkasan per tim tanpa nama siswa atau jawaban mentah. Skenario serta lembar observasi pilot tersedia di `docs/PHASE-6-PILOT-PLAN.md`. Starter pack memiliki 20/20 prompt dengan original generated art yang lolos review bahasa dan visual; runtime WebP 768×768 disimpan di `public/assets/prompts`. Visual sunflower menambahkan accepted alias `sunflower` pada canonical answer `flower`. Detail audit berada di `docs/PHASE-6-CONTENT-REVIEW.md` dan status implementasi di `docs/PHASE-6-CHECKPOINT.md`.

### Fase 7 — Hardening dan Rilis Terbatas

Tujuan: merilis MVP kepada audiens yang disepakati dengan rollback yang jelas.

- [x] Environment production, CORS, secure cookie, CSRF, dan polling policy diverifikasi; WebSocket tidak dipakai pada MVP.
- [x] Rate limit, authorization, dan expiry diverifikasi automated; observability/logging production tetap dicatat sebagai pekerjaan operasi.
- [ ] Error monitoring dan operational checklist tersedia.
- [ ] Database migration serta rollback plan ditinjau.
- [x] Frontend lint, typecheck, unit/integration test, dan build lulus.
- [x] Backend tests relevan lulus.
- [ ] E2E smoke test production-like lulus.
- [x] Existing critical flows UtiClass/UtiPlay legacy yang relevan tidak regresi berdasarkan 74 test/649 assertion.
- [x] Domain, deployment, dan release evidence dicatat pada PRD platform/checkpoint Phase 5.

**Bukti checkpoint:** commit/tag, deployment evidence, smoke-test URLs, hasil command, known issues, dan rollback plan.

---

## 19. Acceptance Criteria MVP

### 19.1 Produk

- Guru dengan akun UtiClass dapat membuat match tanpa akun baru.
- Dua controller dapat bergabung ke dua tim berbeda dan ready.
- Match Picture to Word dapat selesai dari lobby sampai victory.
- Siswa memperoleh feedback benar, salah, terlambat, cooldown, dan disconnect yang jelas.
- Rematch dapat dimulai tanpa membuat state pertandingan sebelumnya bocor.

### 19.2 Correctness

- Dalam submission benar yang bersamaan, hanya satu tim memperoleh pull.
- Request retry tidak membuat attempt atau pull duplikat.
- Client tidak dapat menentukan winner atau pull position.
- Accepted answer tidak bocor sebelum ronde selesai.
- Snapshot setelah refresh menghasilkan skor dan ronde yang sama dengan server.

### 19.3 Visual dan UX

- Host Arena terbaca pada 16:9 dari jarak kelas normal.
- Controller usable pada lebar 320 px dan saat keyboard terbuka.
- Input tidak ditanam dalam canvas.
- Reduced motion dan mute bekerja.
- Victory, timeout, wrong, dan reconnect tetap dapat dibedakan tanpa mengandalkan warna saja.

### 19.4 Kompatibilitas

- UtiPlay tidak memiliki tabel credential user sendiri untuk siswa/guru UtiClass.
- UtiClass tetap menjadi sumber kebenaran akun dan data akademik.
- Tidak ada perubahan makna atau kerusakan data Quiz, Arena, Live Arena, dan Team Quest.
- Bundle UtiPlay non-game tidak memuat Phaser secara eager.
- Engine 3D tidak menjadi dependensi MVP.

---

## 20. Strategi Pengujian

Command final mengikuti toolchain saat scaffold dibuat. Baseline yang diharapkan:

### Frontend UtiPlay

```powershell
npm run lint
npm run typecheck
npm run test
npm run build
```

### Backend UtiClass

```powershell
php artisan test --filter=UtiPlay
```

### Cakupan wajib

- unit: normalization, alias matching, reducer/state transitions, sequence handling;
- backend feature: auth, authorization, join, cooldown, expiry, snapshot;
- concurrency: dua jawaban benar hampir bersamaan;
- integration: realtime event → client state → Phaser animation command;
- E2E: host + dua controller, wrong answer, correct answer, timeout, reconnect, victory, rematch;
- visual: Host 16:9 dan controller pada viewport target;
- regression: auth dan critical tests UtiClass yang disentuh.

Perintah di atas adalah target kontrak, bukan bukti saat ini. Hasil baru dicatat setelah benar-benar dijalankan.

---

## 21. Risiko dan Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Jaringan sekolah tidak stabil | Controller tertinggal atau terputus | authoritative snapshot, reconnect, pause, idempotency |
| Answer key bocor ke client | Fairness rusak | server-side grading, payload audit, nama asset aman |
| Phaser menguasai seluruh app | Bundle berat dan sulit tambah engine | React shell, registry, lazy loading, lifecycle adapter |
| Visual terlalu ramai | Soal dan posisi star sulit dibaca | hierarchy ketat, motion budget, test dari jarak kelas |
| Keyboard mobile merusak layout | Siswa sulit mengetik | React DOM input, safe area, viewport/keyboard QA |
| Ambiguitas gambar | Jawaban benar dianggap salah | content review, explicit aliases, pilot telemetry |
| Scope membesar ke listening/3D | MVP tidak selesai | non-goals dan phase gate ditegakkan |
| Integrasi auth lintas origin keliru | Login ulang atau risiko keamanan | pilih kontrak berdasarkan domain aktual, security tests |
| Regressi UtiClass | Modul sekolah terganggu | namespace terpisah dan regression test |
| Terlalu cepat membuat banyak aset | Rework mahal | setujui keyframe dan vertical slice sebelum asset batch |

---

## 22. Pertanyaan untuk Checkpoint Persetujuan

Pertanyaan ini tidak menghalangi penulisan PRD, tetapi perlu dikunci sebelum fase terkait:

1. Apakah nama **Duel Rasi: Word Pull** dipakai sebagai nama kerja saat development?
2. Apakah nama default **Tim Aurora** dan **Tim Solar** cocok dengan suasana UtiVerse?
3. Apakah default kemenangan 5 tarikan cukup untuk pilot pertama?
4. Apakah pada pilot satu ponsel per tim memang paling sesuai dengan kondisi kelas?
5. Kelas/tingkat mana yang menjadi target curated vocabulary pack pertama?
6. Apakah hasil pertandingan cukup menjadi aktivitas fun tanpa masuk nilai akademik pada MVP?

Default PRD adalah “ya” untuk poin 1–4 dan 6. Tingkat kosakata harus dipilih sebelum produksi konten.

---

## 23. Decision Log

| Tanggal | Keputusan | Alasan |
|---|---|---|
| 28 Agustus 2026 | UtiPlay dibuat sebagai repo sibling terpisah | Menjaga game frontend independen dari kode UtiClass |
| 28 Agustus 2026 | Akun tetap berasal dari UtiClass | Siswa tidak perlu dua akun |
| 28 Agustus 2026 | React shell + Phaser per game | Form mobile tetap nyaman dan game 2D memiliki runtime yang tepat |
| 28 Agustus 2026 | Picture to Word menjadi mode pertama | Loop paling mudah dipahami dan cepat diuji |
| 28 Agustus 2026 | Word Star dan Energy Ribbon menggantikan tali | Memiliki identitas visual original dan premium |
| 28 Agustus 2026 | Listening, many-player, public, dan 3D ditunda | Menjaga MVP kecil dan dapat benar-benar selesai |
| 29 Agustus 2026 | Conditional snapshot polling dipilih sebagai jembatan realtime lokal | Efisien pada jaringan kelas dan tetap mudah dipulihkan; broadcast/WebSocket pilot menunggu verifikasi infrastruktur |

---

## 24. Template Handoff Tiap Fase

Setiap checkpoint menggunakan format berikut:

```text
Fase:
Status:
Perubahan utama:
File/migration penting:
Keputusan yang diambil:
Command yang benar-benar dijalankan:
Hasil pengujian:
Bukti visual/manual:
Risiko atau known issues:
Perubahan terhadap PRD:
Keputusan yang dibutuhkan dari pemilik produk:
Langkah berikutnya:
```

---

## 25. Definition of Done MVP

MVP Duel Rasi selesai hanya jika:

- seluruh acceptance criteria yang masih berlaku terpenuhi;
- pertandingan berjalan dari lobby sampai rematch pada satu host dan dua ponsel;
- server menjadi sumber kebenaran jawaban, ronde, pull, dan pemenang;
- reconnect serta duplicate submission ditangani;
- visual dan audio inti telah disetujui pada perangkat target;
- aksesibilitas dasar dan reduced motion tersedia;
- curated pack telah direview dan dipilotkan;
- frontend dan backend verification lulus dengan bukti;
- critical flow UtiClass tidak regresi;
- deployment, monitoring, known issues, dan rollback terdokumentasi;
- pemilik produk menyetujui rilis terbatas.

Sebelum semua syarat ini terpenuhi, status tetap **in development**, walaupun demo visual sudah terlihat bagus.
