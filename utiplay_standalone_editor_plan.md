# PRD — UtiPlay sebagai Platform Game Mandiri

> **Versi:** 2.0 — Arsitektur Mandiri  
> **Tanggal keputusan:** 28 September 2026  
> **Status:** Phase 0–5 telah memiliki implementasi source dan automated gate hijau. Frontend/API sudah aktif di production; login UtiClass, Studio Pick A Side, serta alur Survival sampai finish/report telah di-smoke-test manual pada 30 September 2026. Acceptance Word Pull production, browser/device matrix, refresh/reconnect, rollback/restore rehearsal, dan rekonsiliasi histori penuh tetap terbuka.
> **Fase aktif:** Phase 6A login/daftar Google atas instruksi pemilik produk; acceptance Phase 4–5 tetap terbuka dan dituntaskan paralel.
> **Frontend saat ini:** React + Vite + TypeScript di repo `UtiPlay`  
> **Backend target:** Laravel API khusus UtiPlay dengan database dan sesi sendiri  

---

## 0. Fungsi dan Kedudukan Dokumen

Dokumen ini adalah kontrak arsitektur lintas produk untuk memisahkan UtiPlay dari UtiClass. Ia mengatur identitas, kepemilikan data, backend, migrasi editor, runtime game, dan pembukaan akses publik.

Keputusan utama dokumen ini **menggantikan** keputusan lama yang menyatakan UtiClass harus menjadi pemilik akun UtiPlay, konten, state pertandingan, dan laporan. Setelah migrasi selesai:

- UtiClass tetap menjadi sumber identitas akademik guru dan siswa;
- UtiClass berperan sebagai **penyedia login tepercaya** bagi UtiPlay;
- UtiPlay menjadi pemilik sesi pengguna, profil UtiPlay, konten, editor, runtime game, dan laporan;
- Google dan email/password menjadi penyedia identitas tambahan bagi pengguna umum;
- pengguna UtiClass tidak membuat password atau kredensial UtiPlay baru.

Kontrak perilaku game yang tidak berhubungan dengan lokasi backend tetap berlaku, termasuk:

- server tetap menjadi otoritas lifecycle, waktu, skor, dan jawaban;
- command mutation tetap idempoten;
- correct answer tidak boleh bocor sebelum Reveal;
- kamera Pick A Side tetap lokal, sementara, dan tidak diunggah;
- A tetap di kiri dan B tetap di kanan;
- game-specific schema tidak dipaksa menjadi satu format soal umum.

Sebelum kode Phase 1 dikerjakan, PRD game, workspace rules, API contract, dan checkpoint yang masih menyebut UtiClass sebagai backend otoritatif wajib diselaraskan pada Phase 0.

---

## 1. Visi Produk

### 1.1 UtiClass

UtiClass adalah aplikasi akademik madrasah untuk:

- identitas guru dan siswa;
- NIP/NISN dan data sekolah;
- materi, tugas, presensi, jurnal, nilai, rapor, dan layanan akademik lain;
- validasi bahwa seseorang masih merupakan warga sekolah yang sah.

UtiClass bukan tempat mengelola paket game, soal UtiPlay, pertandingan, atau laporan game setelah cutover selesai.

### 1.2 UtiPlay

UtiPlay adalah platform game pembelajaran mandiri untuk:

- katalog game;
- Library paket publik;
- Studio/editor konten;
- hosting dan runtime game;
- laporan permainan;
- akun/profil UtiPlay yang dapat berasal dari UtiClass, Google, atau registrasi member.

UtiPlay dapat digunakan oleh warga MTs dan pengguna umum tanpa mengharuskan pengguna umum memiliki NIP atau NISN.

### 1.3 Pengalaman login yang dituju

Pada UtiPlay, pengguna melihat pilihan:

```text
Masuk ke UtiPlay

[ Lanjutkan dengan Google ]
[ Lanjutkan dengan UtiClass ]
[ Masuk dengan Email ]

Belum punya akun? Daftar sebagai member
```

Setelah provider memvalidasi identitas, pengguna selalu kembali dan masuk ke **sesi milik UtiPlay**.

---

## 2. Arsitektur Target

```text
┌─────────────────────────────────────────────────────────────┐
│ UtiClass                                                    │
│ Akademik, NIP/NISN, guru, siswa, status keanggotaan sekolah │
│                                                             │
│ Tanggung jawab integrasi:                                   │
│ - tombol Buka UtiPlay                                       │
│ - authorize identity UtiClass                               │
│ - one-time authorization code                               │
│ - status akun/role/organisasi yang diperlukan               │
└──────────────────────────────┬──────────────────────────────┘
                               │ Login dengan UtiClass
                               │ code + state + PKCE
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ UtiPlay Backend                                             │
│ Laravel API + database + storage + scheduler                │
│                                                             │
│ - user dan linked identities                                │
│ - session UtiPlay                                           │
│ - organisasi dan membership                                 │
│ - Library dan Studio                                        │
│ - pack dan pertanyaan per game                              │
│ - match, round, command, result, report                     │
│ - authorization, rate limit, moderation, retention          │
└──────────────────────────────┬──────────────────────────────┘
                               │ first-party API contract
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ UtiPlay Web                                                 │
│ React + Vite + TypeScript                                   │
│ play.utiverse.app                                           │
│                                                             │
│ Landing · Login · Library · Studio · Arena · Profil          │
└─────────────────────────────────────────────────────────────┘

Google ───────► UtiPlay Backend ◄────── Email/password member
```

### 2.1 Batas deployment yang direkomendasikan

| Komponen | Domain target | Tanggung jawab |
|---|---|---|
| UtiPlay Web | `https://play.utiverse.app` | SPA, Library, Studio, Arena |
| UtiPlay API | `https://api-utiplay.utiverse.app` | auth, data, runtime, storage, scheduler |
| UtiClass | domain UtiClass yang aktif | akademik dan identity provider UtiClass |

Preferred topology:

- repo `UtiPlay` tetap menjadi frontend;
- backend Laravel berada pada repo/deployment terpisah, nama kerja `UtiPlay-API`;
- database UtiPlay terpisah dari database UtiClass;
- frontend memakai same-origin `/api/*` proxy/rewrite ke API bila deployment mendukungnya;
- cookie sesi UtiPlay bersifat `HttpOnly`, `Secure`, dan tidak memakai cookie sesi UtiClass.

Nama repo dan provider hosting final dikunci pada Phase 0. Pemisahan database dan otoritas aplikasi tidak boleh dibatalkan hanya demi menyederhanakan deployment.

---

## 3. Keputusan Produk yang Dikunci

| Area | Keputusan |
|---|---|
| Otoritas UtiClass | identitas akademik dan validasi warga sekolah |
| Otoritas UtiPlay | profil, sesi, authorization, konten, runtime, laporan |
| Backend UtiPlay | Laravel API mandiri |
| Database | database UtiPlay mandiri |
| Login sekolah | `Lanjutkan dengan UtiClass` tanpa membuat password baru |
| Login publik | Google atau email/password member |
| Kredensial NIP/NISN | hanya diverifikasi di UtiClass; tidak dipakai sebagai primary key UtiPlay |
| Sesi setelah login | selalu sesi UtiPlay |
| Auto-link akun | dilarang hanya berdasarkan kecocokan email |
| Hak creator publik awal | guru UtiClass terverifikasi dan admin UtiPlay |
| Member/Google awal | menjelajah dan memainkan konten publik |
| Runtime game | server-authoritative di backend UtiPlay |
| Integrasi hasil ke UtiClass | bukan default; connector akademik menjadi fitur terpisah di masa depan |
| Skema pertanyaan | tetap game-specific; Library menyatukan presentasi, bukan tabel soal |
| Cutover | bertahap, dapat di-rollback, tanpa dual-write jangka panjang |

---

## 4. Aktor, Role, dan Hak Akses

### 4.1 Sumber identitas

| Provider | Pengguna | Kredensial dikelola oleh |
|---|---|---|
| `uticlass` | guru, siswa, admin sekolah | UtiClass |
| `google` | pengguna umum | Google |
| `password` | member umum | UtiPlay |

Provider membuktikan identitas. Hak akses tetap ditentukan oleh UtiPlay melalui role dan capability lokal.

### 4.2 Role awal UtiPlay

| Role/capability | Fungsi |
|---|---|
| `member` | memainkan dan menyimpan aktivitas pribadi yang diizinkan |
| `school_student` | memainkan game menggunakan identitas UtiClass; tidak mengedit konten |
| `school_teacher` | membuat, mengedit, menjadi host, dan menerbitkan konten sesuai policy |
| `creator` | capability tambahan untuk creator publik pada fase lanjutan |
| `moderator` | meninjau laporan dan visibilitas konten publik |
| `admin` | administrasi platform dan dukungan operasional |

### 4.3 Matrix MVP publik

| Aksi | Tamu | Member/Google | Siswa UtiClass | Guru UtiClass | Admin |
|---|---:|---:|---:|---:|---:|
| Melihat katalog publik | Ya | Ya | Ya | Ya | Ya |
| Melihat detail paket publik | Ya | Ya | Ya | Ya | Ya |
| Bergabung via PIN/link bila game mendukung | Ya/terbatas | Ya | Ya | Ya | Ya |
| Menjadi host | Tidak | Ya, paket publik | Tidak | Ya | Ya |
| Menyimpan histori pribadi | Tidak | Ya | Ya | Ya | Ya |
| Membuat/edit paket | Tidak | Tidak pada rilis awal | Tidak | Ya | Ya |
| Menerbitkan paket publik | Tidak | Tidak pada rilis awal | Tidak | Ya, dengan policy | Ya |
| Moderasi | Tidak | Tidak | Tidak | Tidak | Ya |

Hak creator untuk pengguna umum dapat dibuka kemudian tanpa mengganti sistem login.

---

## 5. Kontrak Identitas dan SSO

### 5.1 Prinsip identitas lokal

Setiap orang memiliki satu `users` record di UtiPlay dan satu atau lebih `user_identities`.

Contoh:

```text
UtiPlay User #A
├── provider: uticlass, issuer: class.utiverse.app, subject: usr_01...
└── provider: google, issuer: accounts.google.com, subject: 1039...
```

Record lokal diperlukan untuk ownership paket, host match, preference, audit, dan authorization. Untuk pengguna UtiClass, record ini bukan kredensial kedua karena tidak memiliki password UtiPlay.

### 5.2 Alur `Lanjutkan dengan UtiClass`

1. Pengguna menekan **Lanjutkan dengan UtiClass** di UtiPlay.
2. UtiPlay Backend membuat `state`, PKCE verifier/challenge, dan login transaction berumur pendek.
3. Browser diarahkan ke endpoint authorize UtiClass dengan redirect URI allowlisted.
4. Bila belum login, UtiClass meminta login NIP/NISN sesuai alurnya sendiri.
5. UtiClass memvalidasi status akun dan menerbitkan authorization code sekali pakai.
6. Browser kembali ke callback UtiPlay membawa `code` dan `state`, tanpa membawa profil sensitif pada query string.
7. UtiPlay Backend menukar code secara server-to-server menggunakan PKCE.
8. UtiClass mengembalikan klaim minimum yang ditandatangani/divalidasi.
9. UtiPlay mencari atau membuat identity mapping berdasarkan `issuer + subject`.
10. UtiPlay membuat sesi lokal dan mengarahkan pengguna ke halaman tujuan awal.

Klaim minimum:

- `iss`: issuer UtiClass;
- `sub`: UUID/ULID publik yang stabil, bukan integer database mentah;
- `name`;
- `role`: `guru | siswa | admin`;
- `organization_id` dan `organization_name` bila tersedia;
- `status`: aktif/nonaktif;
- `issued_at` dan `expires_at`.

NIP dan NISN tidak dikirim ke UtiPlay kecuali ada kebutuhan produk yang disetujui terpisah. Email tidak boleh menjadi kunci federasi utama.

### 5.3 Alur Google

1. Pengguna menekan **Lanjutkan dengan Google**.
2. UtiPlay Backend menjalankan OAuth/OIDC dengan `state`, nonce, dan redirect URI tetap.
3. Callback diverifikasi oleh UtiPlay Backend.
4. Identity dicari memakai issuer Google dan subject Google.
5. User/profil UtiPlay dibuat atau dipakai kembali.
6. UtiPlay membuat sesi lokal.

Token Google tidak boleh berada di localStorage. Refresh token tidak disimpan bila tidak diperlukan untuk fitur produk.

### 5.4 Alur registrasi member

- email wajib unik sebagai kredensial password;
- email wajib diverifikasi sebelum fitur yang dapat disalahgunakan diaktifkan;
- password di-hash menggunakan algoritme framework yang aktif;
- login, register, reset password, dan verifikasi memiliki rate limit;
- password tidak pernah dikirim atau disalin ke UtiClass.

### 5.5 Linking dan unlinking

- akun tidak di-link otomatis hanya karena alamat email sama;
- linking dilakukan oleh pengguna yang sedang terautentikasi dan membuktikan kontrol atas provider kedua;
- minimal satu metode login harus tersisa sebelum unlink;
- konflik provider subject harus menghasilkan error yang dapat diaudit;
- admin tidak boleh memindahkan identity antar-user tanpa prosedur dukungan yang tercatat.

### 5.6 Logout dan penonaktifan

- logout UtiPlay menghapus sesi UtiPlay saja;
- logout UtiPlay tidak diam-diam mengeluarkan pengguna dari Google atau UtiClass;
- akun UtiClass nonaktif tidak boleh membuat sesi UtiPlay baru;
- sesi UtiPlay yang sudah ada memiliki TTL dan dapat dicabut oleh UtiPlay;
- kebijakan sinkronisasi status/revocation dicatat dan diuji pada Phase 2.

---

## 6. Kepemilikan Data

| Data | Pemilik final | Catatan |
|---|---|---|
| NIP/NISN, data akademik | UtiClass | tidak disalin kecuali kebutuhan eksplisit |
| Kredensial UtiClass | UtiClass | tidak pernah diterima UtiPlay |
| Google identity mapping | UtiPlay | issuer + subject |
| Password member | UtiPlay | hash saja |
| Profil UtiPlay | UtiPlay | nama tampilan, avatar, preference |
| Organisasi/membership UtiPlay | UtiPlay | berasal dari klaim atau administrasi lokal |
| Paket dan pertanyaan | UtiPlay | source of truth setelah cutover |
| Media paket | UtiPlay | storage dan provenance sendiri |
| Match/round/command | UtiPlay | server-authoritative |
| Laporan game | UtiPlay | retensi per game/policy |
| Nilai/rapor | UtiClass | UtiPlay tidak menulis secara default |

UtiClass tidak membaca langsung database UtiPlay, dan UtiPlay tidak membaca langsung database UtiClass. Integrasi hanya melalui endpoint terotorisasi dan kontrak versi.

---

## 7. Model Data Minimum UtiPlay

### 7.1 Identitas

#### `users`

- UUID/ULID primary identity publik;
- display name;
- primary email nullable;
- avatar URL nullable;
- account status;
- locale/timezone;
- timestamps dan last login.

#### `user_identities`

- `user_id`;
- `provider`: `uticlass | google | password`;
- `issuer`;
- `subject`;
- provider email nullable;
- provider metadata minimum dan terkontrol;
- last verified time;
- unique `provider + issuer + subject`.

#### `password_credentials`

- `user_id` unique;
- password hash;
- verified email timestamp;
- reset/recovery metadata yang aman.

#### `organizations` dan `organization_memberships`

- organisasi sekolah atau komunitas;
- external provider/subject nullable;
- role dan membership status;
- unique identity per issuer.

### 7.2 Konten

Status dan visibility adalah dua hal berbeda:

- status: `draft | published | archived`;
- visibility: `private | unlisted | organization | public`.

`organization` wajib memiliki organization ownership yang valid. `public` wajib melewati policy publication dan dapat diturunkan moderator tanpa menghapus histori.

Untuk migrasi awal, pertahankan model per game:

- Word Pull: pack, prompt, pack-prompt;
- Pick A Side: pack dan question;
- Library menyajikan response katalog yang seragam tanpa memaksa kedua jenis soal masuk satu tabel.

### 7.3 Runtime

Tabel match, team/controller, round, attempt, command, observation, dan report tetap game-specific bila lifecycle berbeda. Semua foreign key pengguna mengarah ke `users` UtiPlay, bukan `users` UtiClass.

Snapshot konten per match wajib dipertahankan agar edit paket tidak mengubah pertandingan yang sudah berjalan atau histori laporan.

---

## 8. Modul Produk UtiPlay

### 8.1 Landing dan Login

- katalog game dapat dilihat tanpa login;
- tombol login menampilkan Google, UtiClass, dan email;
- alasan login dijelaskan sesuai aksi;
- return URL tervalidasi dan tidak boleh menjadi open redirect.

### 8.2 Library

Tab minimum:

1. **Publik** — paket publik yang lolos policy;
2. **Organisasi** — paket untuk sekolah/organisasi pengguna;
3. **Paket Saya** — draft, published, dan archived milik pengguna.

Filter minimum:

- game;
- mata pelajaran;
- jenjang;
- bahasa;
- kata kunci.

### 8.3 Studio

Studio berada sepenuhnya di UtiPlay dan tidak mengarahkan guru kembali ke editor UtiClass.

Phase awal:

- editor Pick A Side text-only;
- metadata, soal A/B, correct option, explanation;
- draft, preview, publish, archive, restore;
- reorder, duplicate, validation, dan dirty-state warning.

Phase berikutnya:

- editor Word Pull;
- media upload/preset dengan provenance;
- readiness dan preview arena.

### 8.4 Arena

- frontend memakai API UtiPlay;
- lifecycle, timer, correctness, score, dan report diputuskan server;
- retry mutation memakai command ID stabil;
- session/cookie yang dipakai adalah session UtiPlay;
- game tetap mempertahankan privacy contract masing-masing.

### 8.5 Profil

- melihat provider yang tertaut;
- link/unlink provider;
- preference;
- histori match yang diizinkan;
- penghapusan akun sesuai retensi dan kewajiban audit.

---

## 9. Kontrak API Tingkat Platform

Base contract tetap dapat memakai `/api/utiplay/*` untuk mengurangi perubahan frontend, tetapi seluruh endpoint dilayani backend UtiPlay setelah cutover.

### 9.1 Auth

```text
GET    /api/auth/session
POST   /api/auth/logout
GET    /api/auth/uticlass/redirect
GET    /api/auth/uticlass/callback
GET    /api/auth/google/redirect
GET    /api/auth/google/callback
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/forgot-password
POST   /api/auth/reset-password
POST   /api/auth/identities/{provider}/link
DELETE /api/auth/identities/{identity}
```

Endpoint callback dapat berupa web route server; nama final mengikuti framework. Kontrak security dan hasil akhirnya tidak berubah.

### 9.2 Library dan Studio

```text
GET    /api/utiplay/library
GET    /api/utiplay/my-packs
POST   /api/utiplay/pick-a-side/packs
GET    /api/utiplay/pick-a-side/packs/{public_id}
PUT    /api/utiplay/pick-a-side/packs/{public_id}
POST   /api/utiplay/pick-a-side/packs/{public_id}/publish
POST   /api/utiplay/pick-a-side/packs/{public_id}/archive
POST   /api/utiplay/pick-a-side/packs/{public_id}/restore
```

Delete permanen hanya untuk draft tanpa histori dan harus terpisah dari archive.

### 9.3 Runtime

Endpoint runtime Word Pull dan Pick A Side yang sudah stabil dipertahankan sebisa mungkin. Host, ownership, state, sequence, idempotency, answer filtering, rate limit, dan privacy assertions dipindahkan ke backend baru tanpa dilemahkan.

---

## 10. Strategi Migrasi dari UtiClass

### 10.1 Data yang diinventarisasi

Minimal mencakup:

- handoff/session integration UtiPlay;
- Word Pull packs, prompts, pivots, matches, teams, rounds, attempts;
- Pick A Side packs, questions, matches, rounds, commands, observations;
- uploader/media dan referensi built-in;
- owner/host foreign key ke pengguna UtiClass;
- scheduler/prune configuration;
- policy, request validation, rate limiter, presenter, service, dan tests.

### 10.2 Mapping pengguna

Sebelum data konten dipindah:

1. UtiClass menyediakan public subject stabil untuk setiap pengguna terkait;
2. UtiPlay membuat identity `uticlass + issuer + subject`;
3. creator/host lama dipetakan ke user UtiPlay tersebut;
4. mapping disimpan dalam migration ledger dan dapat diaudit;
5. foreign key numerik UtiClass tidak menjadi foreign key permanen di UtiPlay.

### 10.3 Aturan pemindahan

- backup dan count sumber dicatat sebelum import;
- import bersifat idempoten;
- `public_id`, slug yang aman, timestamps, snapshots, dan status historis dipertahankan;
- answer/correct option tetap terenkripsi sesuai contract;
- file/media diverifikasi checksum atau keberadaannya;
- data tidak dihapus dari UtiClass pada hari cutover;
- tidak ada dual-write jangka panjang;
- setiap subsystem memiliki freeze window, import, verify, switch, dan rollback sendiri.

### 10.4 Cutover aman

```text
inventory → backup → dry-run import → reconcile counts
          → parity tests → short write freeze → delta import
          → switch frontend/API → smoke → observe
          → rollback atau accept → retention window → decommission
```

Editor UtiClass tidak boleh dihapus atau disembunyikan sebelum Studio UtiPlay mencapai feature parity dan import ownership lulus.

---

## 11. Roadmap dan Checkpoint

### Phase 0 — Kontrak, Inventaris, dan Deployment Decision

**Status:** selesai pada 28 September 2026; bukti ada di `docs/platform/PHASE-0-CHECKPOINT.md`.

Pekerjaan:

- [x] menyelaraskan `GEMINI.md`, workspace rules, PRD Word Pull, PRD Pick A Side, dan API contracts terhadap keputusan backend mandiri;
- [x] menginventarisasi semua file, route, tabel, config, scheduler, test, media, dan data UtiPlay di UtiClass;
- [x] mencatat row count dan relation count development tanpa memutasi produksi;
- [x] menentukan repo/path backend Laravel UtiPlay;
- [x] menentukan domain API, hosting, database, storage, queue, dan scheduler target;
- [x] mendefinisikan rollback dan batas retensi legacy;
- [x] membuat checkpoint Phase 0.

Exit criteria:

- tidak ada dokumen aktif yang masih memerintahkan fitur baru ditulis ke backend UtiClass;
- target deployment dan database disetujui;
- inventory dan dependency map lengkap;
- tidak ada kode runtime, migration, atau data produksi yang diubah pada fase ini.

### Phase 1 — Fondasi Backend UtiPlay

**Status:** selesai secara lokal pada 28 September 2026; bukti ada di `C:\laragon\www\UtiPlay-API\docs\PHASE-1-CHECKPOINT.md`.

Pekerjaan:

- scaffold Laravel API mandiri;
- database, health endpoint, logging, scheduler, test environment;
- `users`, identities, credentials, organizations, memberships;
- session UtiPlay, CSRF, CORS/rewrite, rate limit, error envelope;
- contract tests dan security baseline;
- CI/deployment draft tanpa deploy produksi.

Exit criteria:

- backend dapat berjalan tanpa koneksi database UtiClass;
- sesi UtiPlay dibuat dan dicabut oleh backend UtiPlay;
- user/provider schema mendukung UtiClass, Google, dan password sejak awal;
- secrets tidak masuk Git;
- automated tests lulus dan checkpoint lengkap.

### Phase 2 — Login dengan UtiClass

**Status:** source gate selesai. Login UtiClass → callback → session UtiPlay berhasil pada production berdasarkan smoke manual pemilik produk 30 September 2026; automated browser auth, logout/revocation, dan failure-matrix production tetap terbuka.

Pekerjaan:

- public subject stabil di UtiClass;
- authorize, code exchange, state, PKCE, allowlist, expiry, dan one-time use;
- JIT provisioning user dan organization membership di UtiPlay;
- role mapping guru/siswa/admin;
- session/revocation/logout/error UX;
- migration tests dan audit logging tanpa token sensitif.

Exit criteria:

- guru dan siswa masuk tanpa membuat password UtiPlay;
- setelah callback, browser hanya bergantung pada sesi UtiPlay;
- code reuse, state mismatch, expired code, open redirect, dan disabled user ditolak;
- UtiPlay tetap dapat melayani sesi aktifnya ketika UtiClass sedang tidak tersedia, sesuai TTL policy;
- login lama belum dicabut sebelum flow baru lulus acceptance.

### Phase 3 — Library dan Studio Pick A Side

**Status:** source gate selesai dan flow production Pick A Side create/edit/publish → selector → game telah diverifikasi manual pada 30 September 2026. Policy/answer secrecy tetap dibuktikan automated tests; browser acceptance Word Pull dibedakan di Phase 5.

Pekerjaan:

- migrasi schema konten Pick A Side ke UtiPlay;
- import pack/question dan ownership;
- Library, Paket Saya, editor, preview, publish/archive/restore;
- policy creator, organization, visibility, dan answer secrecy;
- runtime masih dapat memakai jalur legacy selama masa parity yang pendek.

Exit criteria:

- create → edit → preview → publish bekerja di UtiPlay;
- paket published muncul di selector game yang tepat;
- guru non-owner tidak dapat membaca jawaban/edit endpoint langsung;
- counts dan ownership hasil import cocok;
- editor UtiClass tetap tersedia sebagai fallback sampai cutover diterima.

### Phase 4 — Runtime Pick A Side

**Status:** runtime server-authoritative selesai dan deployed. Smoke manual production 30 September 2026 membuktikan login, paket buatan guru, Survival sampai finish, serta report tersimpan. Refresh/reconnect production, camera/no-camera device matrix, rollback rehearsal, dan import histori Pick A Side belum selesai.

Pekerjaan:

- pindahkan lifecycle service, presenter, policy, requests, scheduler, dan tables runtime;
- pertahankan protocol `pick-a-side.v1`;
- migrasi match aktif/historis sesuai keputusan cutover;
- switch frontend ke backend UtiPlay;
- regression, fake-camera, browser/device, privacy, dan production candidate tests.

Exit criteria:

- lifecycle server-authoritative dan recovery setara atau lebih kuat;
- tidak ada correct answer leak;
- tidak ada camera/media upload;
- report dan retention berjalan;
- rollback ke endpoint legacy telah diuji sebelum legacy dibekukan.

### Phase 5 — Word Pull

Pekerjaan:

- migrasi pack/prompt/media/editor;
- migrasi match/team/round/attempt/report;
- switch API Word Pull;
- pertahankan public ID, command idempotency, dan controller join flow;
- full regression kedua game.

Exit criteria:

- Studio Word Pull memiliki feature parity;
- match lama yang dipertahankan tetap dapat direkonsiliasi/dibaca;
- tidak ada ketergantungan runtime frontend kepada session UtiClass;
- kedua game memakai user/session UtiPlay.

> **Status 30 September 2026:** runtime dan Studio/editor Word Pull telah berada di backend UtiPlay dan sudah masuk release production. Rekonsiliasi lokal mengimpor 5 match secara idempoten; 11 match tetap tercatat sebagai `host_subject_missing` sampai host terkait login dan memperoleh subject. Automated gate terbaru: backend UtiPlay 71 test/815 assertion, frontend 17 file/93 test, serta regression UtiClass/UtiPlay legacy 74 test/649 assertion. Yang belum dibuktikan pada backend baru adalah flow Word Pull production lengkap di browser, seluruh host legacy, dan rollback/restore rehearsal.

### Phase 6 — Google, Registrasi Member, dan Library Publik

**Status 1 Oktober 2026:** Phase 6A login/daftar melalui Google telah diimplementasikan lokal atas instruksi pemilik produk. Halaman masuk menyediakan Google/UtiClass, callback kembali ke tujuan awal, serta logout. Google pertama kali mendaftarkan member publik; issuer + subject menentukan akun, tanpa auto-link email. Member dapat host paket publik kedua game; editor/nonpublic tetap dipagari policy. State/nonce/PKCE, signature RSA/claims, one-time callback, rate limit, akun nonaktif dan membership revoked diuji.

Evidence terbaru: backend **120 test/1.144 assertion**, frontend **103 unit test/18 file + 25 E2E**, Pint, lint, typecheck aplikasi/E2E, build, dan diff check lulus. HTTP Google dan session browser memakai fixture test; login OAuth nyata serta production belum dibuktikan. Pemilik produk akan mengisi `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, dan `GOOGLE_REDIRECT_URI` pada backend; screenshot menunjukkan callback production yang sesuai. Panduan di README masing-masing repo. Push slice ini ke `main` disetujui pemilik produk untuk pengujian production; deployment dan smoke OAuth tetap harus diverifikasi terpisah. Password/email registration, moderation/report, privacy/terms/export/delete dan exit criteria Phase 6 penuh tetap terbuka; acceptance Phase 4–5 yang tersisa tetap terbuka.

Pekerjaan:

- Google OIDC;
- registrasi, verifikasi email, login, reset password;
- public library, detail paket, search/filter;
- abuse controls, report content, moderation minimum;
- privacy policy, terms, account deletion/export minimum;
- member dapat host paket publik; public creator tetap gated.

Exit criteria:

- Google dan password menghasilkan sesi UtiPlay yang sama modelnya;
- akun tidak salah merge karena email yang sama;
- pengguna umum tidak memerlukan NIP/NISN;
- unpublished/private/organization content tidak bocor;
- public content mempunyai owner dan jalur report/moderation.

### Phase 7 — Cutover UtiClass

Pekerjaan:

- jadikan UtiPlay source of truth;
- ubah launcher UtiClass menjadi login-provider entry saja;
- bekukan editor/runtime write di UtiClass;
- hapus menu game akademik setelah parity terbukti;
- observability, support playbook, rollback window.

Exit criteria:

- UtiClass hanya memiliki integration/authorize surface yang diperlukan;
- seluruh request Library/Studio/Arena menuju backend UtiPlay;
- tidak ada write baru ke tabel game UtiClass;
- source, deployment, migration, dan browser smoke diverifikasi terpisah.

### Phase 8 — Decommission Legacy

Pekerjaan:

- ekspor/arsip data legacy sesuai policy;
- hapus controller, service, policy, route, scheduler, dan UI legacy yang tidak lagi dipakai;
- drop table hanya melalui migration terencana setelah backup dan retention window;
- jangan menghapus migration historis secara sembarang;
- final recovery drill dan dokumentasi operasi.

Exit criteria:

- restore legacy backup pernah diuji di environment aman;
- tidak ada frontend atau job yang masih merujuk backend legacy;
- penghapusan production dilakukan hanya dengan instruksi eksplisit dan rollback siap.

---

## 12. Strategi Pengujian

### 12.1 Auth

- happy path UtiClass, Google, dan password;
- state/nonce/PKCE mismatch;
- code expired/reused;
- disabled UtiClass user;
- return URL/open redirect;
- JIT provisioning idempotent;
- concurrent first login;
- link/unlink provider;
- email collision tanpa auto-link;
- logout, session expiry, revocation, dan CSRF.

### 12.2 Authorization dan konten

- owner, non-owner, organization member, public member, student, guest, moderator;
- private/unlisted/organization/public visibility;
- draft/published/archived lifecycle;
- direct HTTP endpoint, bukan hanya menu visibility;
- answer key leak assertions;
- archive versus permanent delete;
- media ownership/provenance.

### 12.3 Migrasi

- dry-run tidak menulis;
- import idempoten;
- source/destination counts;
- orphan detection;
- owner identity mapping;
- public ID dan timestamp preservation;
- checksum/media existence;
- rollback rehearsal;
- delta import setelah short freeze.

### 12.4 Runtime

- seluruh regression contract Word Pull dan Pick A Side;
- command idempotency dan stale sequence;
- refresh/reconnect/timer authority;
- privacy/no-camera/camera cleanup;
- report accuracy dan retention;
- load/polling capacity pada jumlah match target.

Build atau unit test tidak membuktikan deployment, production migration, OAuth configuration, browser session, kamera, atau public security. Semua klaim tersebut memiliki evidence gate terpisah.

---

## 13. Keamanan, Privasi, dan Operasi

- tidak ada access token atau authorization code sensitif di log;
- one-time code berumur pendek, hashed saat disimpan, dan single-use;
- redirect URI dan origin memakai allowlist tepat;
- cookie production `HttpOnly`, `Secure`, dan SameSite sesuai topology;
- secrets Google/UtiClass disimpan di environment/secret manager;
- login dan mutation memiliki rate limit berbeda;
- audit event mencatat actor, action, target, provider, dan hasil tanpa credential;
- backup database dan media UtiPlay berdiri sendiri;
- scheduler prune dan queue memiliki health/failed-job visibility;
- penghapusan akun tidak boleh merusak referential integrity laporan yang wajib dipertahankan;
- camera/media privacy contract Pick A Side tidak berubah akibat migrasi backend.

---

## 14. Rollback Principles

1. Jangan membersihkan UtiClass lebih dahulu.
2. Jangan menjalankan dua source of truth aktif dalam waktu lama.
3. Setiap switch endpoint memiliki feature flag/config yang dapat dikembalikan selama rollback window.
4. Import baru tidak mengubah source sampai reconciliation diterima.
5. Bila smoke gagal, frontend kembali ke endpoint legacy dan write freeze dibuka secara terkontrol.
6. Data yang dibuat di backend baru selama cutover harus direkonsiliasi sebelum rollback permanen.
7. Drop table dan penghapusan kode legacy hanya dilakukan setelah restore drill.

---

## 15. Risiko Utama

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Membersihkan menu UtiClass terlalu cepat | guru kehilangan editor | pertahankan legacy sampai parity/cutover |
| Auto-link berdasarkan email | akun berbeda tergabung | link eksplisit berbasis provider subject |
| Numeric user ID dipakai lintas sistem | collision dan coupling | stable issuer + subject dan user UUID UtiPlay |
| Dual-write berkepanjangan | data berbeda | short freeze + delta import + single authority |
| SSO hanya memindahkan cookie UtiClass | UtiPlay tetap bergantung | code exchange server-to-server + sesi UtiPlay |
| Public publish tanpa moderasi | spam/konten berbahaya | creator gated, report, moderator, rate limit |
| Generalisasi skema semua game | regresi dan model lemah | pertahankan game-specific schema |
| Cutover mengurangi security runtime | answer leak/duplicate transition | port tests dan protocol tanpa pelemahan |
| Deployment frontend/API tidak sinkron | production rusak | release pair, health check, rollback config |
| Data/media hilang | histori rusak | backup, checksum, count reconciliation, restore drill |

---

## 16. Non-Goals Tahap Migrasi Awal

- mengubah mekanik inti Word Pull atau Pick A Side;
- membuat satu universal question schema;
- membuka creator publik untuk semua akun pada hari pertama;
- sinkronisasi nilai otomatis ke UtiClass;
- memindahkan data akademik, NIP, atau NISN ke UtiPlay;
- face recognition, camera recording, atau media upload Pick A Side;
- menghapus tabel/kode UtiClass sebelum cutover dan retention gate;
- deployment atau mutasi production tanpa instruksi eksplisit.

---

## 17. Current-State Snapshot — 30 September 2026

- UtiPlay memiliki backend Laravel, database, session, identity mapping, Library, dan Studio sendiri.
- Login guru/siswa melalui UtiClass menghasilkan session UtiPlay dan telah lolos smoke production; UtiClass tetap identity provider dan jalur legacy dipertahankan untuk rollback.
- Pick A Side frontend production memakai API/runtime UtiPlay, termasuk selector paket Studio, match, round, command, observation, report, rate limit, dan retention scheduler. Smoke manual production mencakup create soal, Survival, finish, dan report.
- Kunci jawaban Pick A Side tetap disaring sampai Reveal dan kamera tetap lokal tanpa upload.
- Runtime Word Pull sudah berpindah ke backend UtiPlay (`/api/v1/utiplay/*`) dan frontend Word Pull memakai session UtiPlay; **Studio/editor Word Pull (pack, prompt, media upload, UI Studio)** juga sudah berpindah ke backend UtiPlay. **Rekonsiliasi match legacy Word Pull juga selesai lokal** (`utiplay:import-legacy-matches`: 5 match terimpor idempoten + ledger audit, 11 skip `host_subject_missing`, count RECONCILED, report/snapshot terbaca via HTTP) — detail dan bukti ada di `docs/platform/PHASE-5-CHECKPOINT.md`. Sisa fokus Phase 5: acceptance render UI di browser.
- Data match aktif/historis Pick A Side belum diimpor. Browser/device matrix, refresh/reconnect production, Word Pull browser smoke, serta rollback/restore rehearsal belum lengkap.
- Production 30 September 2026 merespons sehat: `play.utiverse.app` dan `/api/health` = 200, credentialed CORS/preflight benar, guest session = 401, public library = 200, `Permissions-Policy` mengizinkan camera self dan menolak microphone, serta CSP memuat allowlist API. Asset hash HTML production identik dengan build frontend lokal. Exact backend commit parity belum diekspos oleh health payload.
- Snapshot repo saat evidence terakhir: UtiPlay `9496292`, UtiPlay-API `0e5ecdd`, dan UtiClass `d52d36a`; ketiganya bersih dan sama dengan `origin/main`.

---

## 18. Decision Log

| Tanggal | Keputusan | Alasan |
|---|---|---|
| 2026-08-28 | UtiClass menjadi backend awal UtiPlay | mempercepat MVP dan memakai akun sekolah yang sudah ada |
| 2026-09-28 | UtiPlay menjadi platform mandiri dengan backend/database sendiri | UtiClass harus fokus akademik dan UtiPlay perlu menerima pengguna umum |
| 2026-09-28 | UtiClass berubah menjadi identity provider bagi UtiPlay | guru/siswa tetap login tanpa membuat kredensial kedua |
| 2026-09-28 | Google dan password menjadi provider UtiPlay | pengguna umum tidak memiliki NIP/NISN |
| 2026-09-28 | Sesi setelah login selalu dimiliki UtiPlay | menghapus ketergantungan runtime pada cookie/session UtiClass |
| 2026-09-28 | Creator publik belum dibuka pada rilis awal | mengendalikan moderasi dan abuse saat platform baru dibuka |
| 2026-09-28 | Migrasi dilakukan per-subsystem dan legacy dipertahankan selama rollback window | melindungi game production dan histori pengguna |

---

## 19. Definition of Done Pemisahan Platform

Pemisahan dinyatakan selesai hanya bila:

- login UtiClass, Google, dan password menghasilkan sesi UtiPlay;
- pengguna UtiClass tidak membuat password baru;
- UtiPlay berjalan tanpa akses langsung ke database UtiClass;
- Library dan Studio memakai backend UtiPlay;
- Word Pull dan Pick A Side runtime memakai backend UtiPlay;
- content ownership dan histori telah direkonsiliasi;
- UtiClass tidak lagi menerima write game;
- privacy, authorization, answer secrecy, idempotency, dan retention tests lulus;
- backup/restore serta rollback pernah diuji;
- frontend/API source parity, deployment, migration, browser auth, dan game smoke memiliki bukti masing-masing;
- legacy baru didecommission setelah retention window dan persetujuan eksplisit.

---

## 20. Langkah Berikutnya

Langkah berikutnya adalah: (1) smoke Word Pull production lengkap, (2) refresh/reconnect serta camera/no-camera browser/device matrix, (3) rollback dan restore rehearsal, (4) melanjutkan delta import setelah subject host tersedia serta merancang import histori Pick A Side, lalu (5) memulai Phase 6 Google/member/public. Cutover tidak boleh mematikan backend legacy lebih dahulu.

Kelanjutan acceptance 30 September 2026 dicatat di `docs/platform/PRODUCTION-SMOKE-2026-09-30.md`: browser interaktif berhasil tersambung, Word Pull lobby/Ready dan refresh Host diuji, bug recovery controller diperbaiki lokal, serta runner Playwright memiliki 11 tes lulus. Full Word Pull masih memerlukan akun kedua untuk Solar; hasil fixture lokal tidak menutup gate production/device.

