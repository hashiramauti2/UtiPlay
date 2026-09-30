# Phase 0 Checkpoint — Standalone UtiPlay Platform

Tanggal: 28 September 2026  
Status: **selesai untuk fondasi lokal; belum ada deployment atau migrasi produksi**

## Keputusan terkunci

- Frontend tetap React/Vite pada `C:\laragon\www\UtiPlay`, target `play.utiverse.app` di Vercel.
- Backend baru adalah Laravel API terpisah pada `C:\laragon\www\UtiPlay-API`.
- Domain target API adalah `api-play.utiverse.app`.
- Backend dan database UtiPlay berdiri sendiri; tidak membaca database UtiClass secara langsung.
- UtiClass menjadi identity provider untuk NIP/NISN. Setelah callback, session dimiliki UtiPlay.
- Google dan password/email adalah provider pengguna umum; pengguna UtiClass tidak membuat password kedua.
- Core backend tetap Laravel. Cloudflare dipakai sebagai edge/WAF dan R2 bila diperlukan; Workers/Durable Objects baru dipertimbangkan untuk hotspot realtime setelah ada ukuran beban.
- Database target: MySQL/MariaDB terpisah. Queue/cache awal dapat memakai database; Redis menjadi upgrade operasional ketika beban membenarkan.
- Scheduler dijalankan oleh cron Laravel. Worker queue memakai supervisor/process manager pada host yang mendukung.
- Media target memakai storage abstraction S3-compatible; local disk boleh untuk development.

## Bukti Phase 0

- PRD platform, README, Gemini context, rules Pick A Side, PRD Word Pull, PRD Pick A Side, dan kontrak API legacy telah diberi precedence/cutover note.
- Rule UtiClass sekarang membatasi perubahan game baru ke migration/SSO/legacy safety.
- Inventory teknis dan snapshot data development ada di `docs/platform/UTICLASS-LEGACY-INVENTORY.md`.
- Audit lokal menemukan 43 route, 6 migration, 13 model, 7 service, 11 form request, 5 feature-test file, satu scheduler, Studio Word Pull, media upload, dan session handoff legacy.
- Snapshot row count diambil read-only; tidak ada migration atau mutasi data yang dijalankan.
- Perubahan lokal milik pengguna pada `UtiClass/resources/js/layouts/AuthenticatedLayout.tsx` tetap tidak disentuh.

## Rollback dan retention map

- Setiap subsystem memakai feature/config switch sehingga frontend dapat diarahkan kembali ke endpoint legacy selama observation window.
- Source table dan media UtiClass tidak dihapus pada cutover.
- Import memakai ID mapping dan batch manifest yang dapat direkonsiliasi/diulang secara idempotent.
- Bila count, ownership, report, atau smoke gagal, hentikan write pada backend baru dan kembalikan traffic subsystem ke legacy.
- Durasi retention produksi belum ditetapkan; keputusan tersebut wajib dibuat sebelum Phase 7 dan membutuhkan backup/restore evidence.

## Risiko terbuka

- Endpoint identity-provider UtiClass belum ada; flow handoff lama bukan OIDC-style code exchange target.
- Jumlah dan checksum data produksi belum diaudit karena production tidak dimutasi atau diakses pada fase ini.
- Hosting backend/database final masih memerlukan provisioning nyata dan secret, tetapi kontrak topologi sudah dikunci.
- Editor legacy tidak boleh disembunyikan sebelum Studio baru mencapai parity.

## Exit criteria

- [x] dokumen aktif tidak lagi memerintahkan fitur platform baru ditulis permanen ke UtiClass;
- [x] target repo, domain, runtime, database, storage, queue, dan scheduler ditentukan;
- [x] inventory file/dependency/data development tercatat;
- [x] rollback map dan batas decommission tercatat;
- [x] tidak ada deployment, migration, atau mutasi production.

Phase berikutnya: **Phase 1 — Fondasi Backend UtiPlay**.
