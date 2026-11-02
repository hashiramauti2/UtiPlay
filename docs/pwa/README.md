# PWA UtiPlay

Implementasi 2 November 2026 (WITA). Pemasangan opsional memakai aplikasi web dan API yang sama. Tidak memerlukan aplikasi Android/iOS terpisah atau migrasi backend.

## Pengalaman pengguna

- Tombol **Pasang UtiPlay** ada pada hero beranda. Tidak membuka dialog atau meminta instalasi otomatis saat pengguna masuk melalui PIN.
- Chrome/Edge yang mengirim `beforeinstallprompt` menampilkan **Pasang sekarang**. Prompt browser hanya dipanggil setelah pengguna menekan tombol tersebut. Pembatalan/kegagalan tidak menghalangi bermain.
- Browser tanpa prompt menerima panduan manual. iPhone/iPad: Safari → Bagikan → Tambahkan ke Layar Utama. Android: menu Chrome → Instal aplikasi/Tambahkan ke layar utama. Laptop: Chrome/Edge → ikon instal/menu browser jika tersedia.
- Promosi instalasi disembunyikan di jendela standalone atau setelah event `appinstalled`. Instalasi Android dari tab browser lain tidak selalu dapat dideteksi; panduan manual tetap aman.
- Ikon normal 192/512 px dan maskable 512 px memakai logo yang sudah ada. Maskable mempunyai latar opaque dan seluruh logo berada dalam lingkaran aman tengah. Regenerasi: `python scripts/generate-pwa-icons.py` (Pillow).
- Aplikasi membuka beranda. Shortcut manifest menyediakan **Gabung dengan PIN** dan **Buka Studio**; otorisasi Studio tetap mengikuti akun.
- Tidak memaksa orientasi atau fullscreen. Dukungan dan cara pemasangan mengikuti browser/perangkat.

## Koneksi, cache, dan pembaruan

- Service worker hanya didaftarkan pada build produksi di secure context (HTTPS atau localhost); development Vite tidak mendaftarkannya.
- Precache hanya halaman offline, CSS/JS offline, ikon PWA, dan font. Tidak mengunduh semua game saat instalasi.
- JS/CSS hasil build dicache saat pertama dipakai, memakai daftar URL tepat yang dibuat Vite. File lain tidak masuk cache otomatis. Cache dipisahkan menurut versi build, template worker, dan isi aset precache.
- Hanya GET same-origin tanpa query untuk URL aset yang diizinkan yang memakai cache. API, auth, POST/jawaban, soal privat, audio, upload, dan URL bertoken tidak dimasukkan. HTML aplikasi selalu diminta ke jaringan.
- Jika navigasi `/` atau `/join` gagal terhubung, halaman offline tampil pada URL asli. **Coba lagi** memuat URL yang sama termasuk PIN/room. Event online hanya menampilkan pesan, tanpa navigasi otomatis. Callback auth dan URL handoff dikecualikan dari fallback ini.
- Permainan live, akses akun/paket, dan penyimpanan hasil tetap memerlukan jaringan. Belum ada unduhan paket atau antrean jawaban offline. Ini bukan bukti peningkatan kapasitas Tournament.
- Worker baru memakai lifecycle browser biasa: **tidak ada `skipWaiting`, `clients.claim`, atau reload otomatis**. Versi baru menunggu semua tab/jendela UtiPlay lama ditutup. Selesaikan permainan/draf, tutup semua jendela UtiPlay, lalu buka kembali untuk menggunakan worker terbaru. Saat aktivasi, hanya cache publik UtiPlay versi lama yang dibersihkan; storage aplikasi dan cache pihak lain tidak dihapus.
- Header worker/manifest dan tipe MIME disiapkan untuk Vercel dan Apache. Seluruh CSS/JS offline berasal dari file same-origin agar sesuai CSP tanpa inline script/style.

## Validasi lokal

```bash
npm run build
npm run test:pwa
```

Runner khusus menggunakan build produksi pada port 4175, terpisah dari suite Vite development. Jangan menjalankan `test:pwa` tanpa build terbaru. Tidak menambahkan dependency produksi baru.

**14 skenario Chrome lulus**: manifest/ukuran ikon; nol error installability pada profil Chrome biasa; dialog desktop, HP kecil, portrait dan landscape; pemulihan fokus keyboard; panduan iPhone/Android; prompt opsional dan pembatalan; standalone; cache publik dan pengecualian data privat; offline room/PIN dan retry; pembaruan dengan dua tab, retensi isian PIN, serta pembersihan cache milik sendiri saja. Prompt dan identitas perangkat pada sebagian tes memakai simulasi. Normal browser context Playwright bersifat incognito; satu tes memakai profil Chrome sementara biasa untuk pemeriksaan installability penuh.

Regresi navigasi/PIN: **23 skenario lulus**, meliputi guru/tamu pada 10 ukuran viewport dan navigasi tamu pada 3 ukuran. Unit frontend: **236 tes lulus**. Lint, typecheck aplikasi/E2E, build, dan diff check lulus. Backend dan room produksi tidak diubah. Instalasi native nyata pada HP Android/iPhone dan penerimaan perangkat fisik tetap belum diuji.

Bukti: [beranda HP](evidence/2026-11-02/home-phone.png), [panduan HP](evidence/2026-11-02/install-phone.png), [panduan desktop](evidence/2026-11-02/install-desktop.png), [koneksi terputus](evidence/2026-11-02/offline-phone.png).

Rujukan platform: [lifecycle service worker](https://web.dev/articles/service-worker-lifecycle), [pemanggilan prompt instalasi](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Trigger_install_prompt).

## Rilis

Implementasi **`dc74a17`** dipush ke `origin/main` atas instruksi pengguna. Pada **2 November 2026, 16.36 WITA**, `https://play.utiverse.app` sudah menyajikan manifest dengan MIME `application/manifest+json`, worker JavaScript dengan `Cache-Control: no-cache, no-store, must-revalidate`, serta tautan manifest pada HTML.

Smoke Chrome pada domain produksi menggunakan konteks anonim terpisah: worker `/sw.js` berstatus **activated** dengan scope `/`, nol error installability terkait aplikasi (incognito dikecualikan), dialog pemasangan tampil, navigasi `/join` saat koneksi dimatikan menampilkan halaman offline, dan **Coba lagi** setelah online kembali membuka input PIN. Tidak ada page error atau penulisan room/data produksi. Pemeriksaan ini tidak memasang aplikasi di perangkat nyata.

Bukti produksi: [hasil terstruktur](evidence/2026-11-02/production-verification.json), [dialog HP](evidence/2026-11-02/production-install-phone.png), [halaman offline HP](evidence/2026-11-02/production-offline-phone.png).
