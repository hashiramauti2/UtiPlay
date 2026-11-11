# Target latihan Arcade

Arcade menampilkan target latihan tetap 80% sebelum bermain, pada hasil putaran selesai, dan pada riwayat putaran selesai. Target ini merupakan panduan latihan, bukan nilai rapor atau pernyataan penguasaan seluruh materi.

- Target soal = pembulatan ke atas dari 80% seluruh soal paket.
- Hanya hasil soal berstatus `complete` yang dihitung. Poin, bonus waktu, dan kredit parsial tidak menentukan pencapaian target.
- Soal yang belum dimainkan tetap masuk jumlah seluruh soal. Hasil antarputaran tidak dijumlahkan.
- Putaran aktif dan kedaluwarsa tidak menerima status target akhir.
- Siswa bebas mengulang sampai target tercapai; pembahasan dan tombol main lagi tetap tersedia.
- Berlaku pada Arcade akun dan latihan/pratinjau lokal. Mode Live dan leaderboard tidak diubah.

Perhitungan berada di `src/games/arcade/training-target.ts`. Tidak memerlukan migrasi atau perubahan API. Batas saat ini seragam 80%; pengaturan batas oleh guru belum tersedia.

Validasi: tes unit pembulatan/ambang, tes browser hasil dan kredit parsial, serta regresi riwayat dan latihan. Suite unit penuh juga memiliki kegagalan lama pada `studio-authoring.test.ts` mengenai batas pilihan jawaban 200 versus 80 karakter; file tersebut dan implementasinya tidak diubah dalam fitur ini.
