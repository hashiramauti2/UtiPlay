# Perbaikan UX/UI UtiPlay — 16 Oktober 2026

Perbaikan mengikuti [audit 15 Oktober](../2026-10-15/UX-UI-AUDIT.md). Catatan ini merekam validasi lokal sebelum pengiriman source. Deployment dan penerimaan production memerlukan bukti terpisah.

## Hasil

Beranda dan Studio memakai `AppHeader` yang sama, termasuk navigasi Game/Studio dan menu akun. Warna aplikasi memakai navy–sian, font sistem eksplisit, tombol/field dengan pola bersama, dan ikon fungsi SVG. Identitas serta warna tim tetap berada dalam permainan.

Studio memiliki judul halaman, pemilih game, dan cakupan paket di area kerja. Form pembuatan paket dibuka sesuai kebutuhan. Kedua daftar game menggunakan pencarian dan filter status dengan pola visual yang sama; izin pembuatan/edit paket tetap mengikuti kemampuan akun dari backend.

## Aset logo

Sumber resmi dari folder yang diberikan pengguna: `G:\My Drive\00. PENTING WEB\LOGO CONCEPT\UtiPlay`.

| Asal | Penggunaan |
| --- | --- |
| `02. LANDSCAPE LOGO.png` | Header beranda/Studio, footer, header persiapan dan transisi permainan, serta callback akun. |
| `01. STACKED LOGO.png` | Identitas utama pada kartu halaman masuk. |
| `03. FAVICO LOGO.png` | Favicon 64px, ikon sentuh 180px, ikon ringkas pada arena Pick A Side, serta ilustrasi hubungan produk. |

Versi aplikasi berada di `public/assets/brand`. `scripts/prepare-brand.ps1` menghasilkan ukuran web dari sumber tanpa menggambar ulang logo. Berkas sumber di Google Drive tidak diubah. Aplikasi membaca aset yang sudah disimpan dalam proyek, sehingga tidak membutuhkan drive G: pada server produksi. Favicon bintang lama dihapus.

## Penutupan temuan audit

| No. | Perubahan dan bukti |
| --- | --- |
| 01 | Login mempunyai scroll sendiri. Pada 320×568 dengan beberapa pesan gagal, tombol UtiClass dapat digulir hingga seluruh tombol terlihat. |
| 02 | Game dan Studio tetap tersedia di header pada 320px, 390px, dan desktop; guest hanya memiliki satu tombol Masuk. |
| 03 | Kedua editor mendaftarkan perubahan belum disimpan pada penjaga navigasi bersama. Pergantian game, cakupan, tombol kembali, tautan halaman, dan logout memeriksa perubahan. Refresh/penutupan tab memakai perlindungan `beforeunload` browser. Dialog aplikasi menyediakan Tetap mengedit atau Buang perubahan; tidak melakukan penyimpanan diam-diam. |
| 04 | Indikator membedakan belum ada sesi, memeriksa, perlu masuk, terhubung, menyambungkan ulang, dan gagal. Status terhubung membutuhkan snapshot sesi aktif. |
| 05 | Fondasi warna/teks dan kontrol bersama berada di `src/ui/ui.css`. Styling header/identitas lama yang tidak digunakan dihapus. |
| 06 | Akun aktif memiliki inisial, nama yang dibatasi panjangnya, serta menu Studio saya/Keluar. Nama lengkap dan peran tetap dapat dibaca dalam menu HP. Error akun memiliki label dan retry. Escape menutup menu dan mengembalikan fokus. |
| 07 | Font aplikasi dan canvas memakai font sistem; referensi Inter yang tidak dimuat dihapus. Semua kontrol mewarisi font. Tombol retry Studio kini setinggi 44px dan memakai font aplikasi, menggantikan Arial native 13,33px. |
| 08 | Navigasi, akun, audio, layar penuh, mode cermin, dan dialog memakai komponen ikon SVG yang sama. Logo Google tetap memakai bentuk provider. |
| 09 | Logo resmi diterapkan sesuai konteks melalui komponen Brand serta favicon/touch icon baru. |
| 10 | Header Studio kini berisi navigasi aplikasi dan akun. Pemilih game/cakupan berada di toolbar konten; label tidak dipaksa membungkus seperti audit 320px. Pencarian dan filter tidak lagi menjadi form besar yang mendominasi layar. |
| 11 | Konfirmasi editor/hapus permanen memakai dialog aplikasi dengan fokus awal pada batal dan dukungan Escape. Retry memakai tombol aplikasi; callback gagal juga memakai kartu/tombol bersama. |
| 12 | CTA menjadi Siapkan permainan, bahasa koleksi/status dirapikan, dan penjelasan masuk mencakup Google maupun akun sekolah. Teks tidak mengubah aturan akses member/guru/admin. |

## Verifikasi

- `npm run lint`: lulus.
- `npm run typecheck`: lulus.
- `npm run test:e2e:typecheck`: lulus.
- `npm test`: 18 file, 103 test lulus.
- `npm run test:e2e`: 40 test lulus, termasuk skenario game dan pemulihan yang sudah ada.
- Suite UX baru berisi 10 test: layar pendek, tiga ukuran navigasi, menu akun/nama panjang, pembatalan hapus, kedua editor, perpindahan cakupan/halaman, simpan lalu keluar, serta kondisi backend gagal. Suite ini diulang setelah penyesuaian jarak/ikon akhir.
- `npm run build`: lulus; target API produksi tetap `https://api-play.utiverse.app`. Phaser tetap berada di chunk terpisah.
- `git diff --check`: diperiksa sebelum penyerahan.

Screenshot diperiksa langsung untuk beranda, Studio, dan login. Pengujian akun guru/member serta editor menggunakan API fixture lokal. Backend lokal 8010 tidak aktif saat inspeksi browser langsung; screenshot dengan penanda `offline` merekam kondisi itu. Fixture tidak membuktikan keberhasilan OAuth, penyimpanan ke backend nyata, kamera/perangkat fisik, atau deployment production.

## Bukti visual

![Beranda desktop setelah perbaikan](assets/home-1440.png)

![Studio akun guru pada 320px — data fixture](assets/studio-teacher-320-fixture.png)

- [Menu akun guru pada HP — fixture](assets/account-teacher-320-fixture.png)
- [Beranda guest 320px — fixture](assets/home-guest-320-fixture.png)
- [Login dengan scroll hingga metode UtiClass, 320×568 — fixture error](assets/login-320-fixture.png)
- [Halaman masuk dengan logo stacked, 390px — backend lokal offline](assets/login-390-offline.png)
- [Studio desktop — backend lokal offline](assets/studio-1440-offline.png)
