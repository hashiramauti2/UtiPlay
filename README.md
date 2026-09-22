# UtiPlay

Frontend/game hub untuk permainan belajar UtiClass. MVP pertama adalah **Duel Rasi: Word Pull**.

## Dokumen produk

- `PRD-DUEL-RASI-WORD-PULL.md` — kontrak produk dan implementasi Duel Rasi.
- `PRD-PICK-A-SIDE-CAMERA-QUIZ.md` — kontrak lengkap game kamera **Pick A Side**, termasuk privasi, API, state machine, fase implementasi, pengujian, dan handoff.

## Menjalankan lokal

Persyaratan: Node.js 20+ dan npm.

```bash
npm install
npm run dev
```

Server memakai `http://127.0.0.1:5174` agar tidak bertabrakan dengan Vite UtiClass pada port 5173.

Vertical slice lokal:

- Host Arena: `http://127.0.0.1:5174/?view=host`
- Controller Aurora: `http://127.0.0.1:5174/?view=controller&team=aurora`
- Controller Solar: `http://127.0.0.1:5174/?view=controller&team=solar`

Mode online UtiClass (Fase 4, membutuhkan session login UtiClass):

- Host online: `http://127.0.0.1:5174/?view=host&online=1`
- Controller online: URL join berisi `match`, `team`, dan PIN yang ditampilkan Host/QR.

Buka ketiganya pada tab berbeda dengan origin yang sama (`127.0.0.1`) agar mock state tersinkron melalui browser storage.

Validasi kualitas:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Konvensi environment

Salin `.env.example` menjadi `.env.local` bila membutuhkan konfigurasi lokal. Nilai yang diawali `VITE_` tersedia di frontend melalui `import.meta.env`.

- `VITE_API_BASE_URL`: base URL API UtiClass. Default lokal adalah `/api`.
- `VITE_UTICLASS_URL`: origin UtiClass untuk one-time login handoff. Default lokal `http://uticlass.test`.

UtiPlay memakai identitas UtiClass; frontend ini tidak membuat akun kedua. Detail endpoint dan kontrak autentikasi ada di `docs/PHASE-3-API-CONTRACT.md`.

## Arsitektur awal

`src/games/registry.ts` adalah registry game. Setiap game mendaftarkan metadata, capability, versi protokol, dan loader dinamis. Engine game tidak dimuat oleh shell sebelum game terkait dibuka. Dependensi 3D sengaja belum dipasang pada MVP.

Phaser hanya dimuat ketika Host Arena Word Pull dibuka, termasuk arena online. Fase 4 memakai conditional snapshot polling satu detik (`204` saat tidak berubah) sebagai transport pilot MVP dan telah diverifikasi pada tiga browser context terautentikasi. Broadcast/WebSocket tetap menjadi opsi setelah kebutuhan skala pilot diukur.

Hardening Fase 5 menambahkan loading/error/reconnect/expired states, timeout request, safe idempotent retry, online mute/audio cleanup, reduced-motion, dan layout controller yang aman untuk viewport/keyboard ponsel. Bukti berjalan dicatat di `docs/PHASE-5-CHECKPOINT.md`.
