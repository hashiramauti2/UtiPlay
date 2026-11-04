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

## Gangguan koneksi 4 November 2026

Log akses hosting mencatat `OPTIONS /api/v1/auth/session` dari Chrome dengan referer `play.utiverse.app` ditolak HTTP 403 pada **10.06.14 WITA**. Log web server juga mencatat penanganan halaman error 403 pada waktu yang sama. Ini bukti penolakan di jalur hosting, bukan bukti cache PWA menyimpan status akun: pemeriksaan browser mengonfirmasi request API tidak dilayani service worker. Rule hosting yang menolak request belum diketahui. Panel Resource Usage tidak melaporkan masalah batas sumber daya selama 24 jam terakhir; pemeriksaan ini tidak membuktikan kapasitas kelas/live.

Klien API dan foto akun menghapus header `X-Requested-With` yang tidak diperlukan backend. GET sekarang cukup memakai header Accept yang diizinkan CORS tanpa preflight tambahan. Cookie, CORS origin allowlist, JSON body, dan token CSRF pada penyimpanan tetap berlaku. Status akun yang gagal dicoba lagi saat koneksi kembali atau tab aktif kembali, tanpa polling berulang dan tanpa memuat ulang permainan. Pesan halaman cadangan menjelaskan bahwa koneksi ke server bisa terganggu meskipun internet perangkat aktif.

Perubahan ini mengurangi satu jalur kegagalan yang terbukti; bukan bukti seluruh gangguan sporadis sudah terselesaikan. UtiClass juga memperlihatkan fallback saat koneksi navigasi gagal, tetapi penyebab transportnya belum terbukti sama. Perubahan lokal harus dirilis dan diverifikasi terpisah di produksi.

Validasi lokal perbaikan: **237 unit test dan 15 skenario PWA Chrome lulus**, termasuk pemulihan akun setelah HTTP 503, header GET tanpa preflight tambahan, cache privat, pemulihan PIN, dan lifecycle dua tab. Uji lifecycle menunggu aktivasi worker setelah tab terakhir ditutup sebelum membuka tab baru. Lint, build, typecheck aplikasi/E2E, serta diff check lulus. Tidak ada perubahan konfigurasi hosting atau deployment dalam pemeriksaan ini.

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
