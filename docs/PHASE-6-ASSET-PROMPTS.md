# Phase 6 — Prompt Set dan Provenance Visual

Tanggal generasi: 29 Agustus 2026
Generator: OpenAI built-in ImageGen
Use case: `stylized-concept`

## Kontrak gaya bersama

Setiap aset adalah ilustrasi game edukasi persegi untuk Duel Rasi: Word Pull: satu subjek tunggal di tengah, latar cosmic classroom biru navy dengan halo nebula cyan-violet, polished 2D cel shading, rim light, siluet jelas, terbaca pada ukuran kecil, dan cocok untuk siswa usia 13–15. Seluruh prompt melarang teks, huruf, label, logo, karakter tambahan, watermark, serta petunjuk jawaban selain objek utama.

## Subject prompt set

| File | Subject request |
|---|---|
| `wp-001.webp` | One unmistakable red apple with a short brown stem and one small green leaf. |
| `wp-002.webp` | One closed blue school reading book with visible cream page edges. |
| `wp-003.webp` | One butterfly with two symmetrical pairs of colorful open wings. |
| `wp-004.webp` | One bright stylized sun sphere with a warm corona and short radiant rays. |
| `wp-005.webp` | One retro-futuristic rocket with fins and a gentle blue exhaust glow. |
| `wp-006.webp` | One friendly orange tabby cat sitting upright. |
| `wp-007.webp` | One full-body African elephant with large ears and a long trunk. |
| `wp-008.webp` | One complete modern bicycle with both wheels, pedals, handlebar, and saddle visible. |
| `wp-009.webp` | One open rain umbrella with a curved handle. |
| `wp-010.webp` | One ripe curved yellow banana, intact and unpeeled. |
| `wp-011.webp` | One simple wooden chair with four legs, backrest, and seat visible. |
| `wp-012.webp` | One round analog wall clock with clear hands and tick marks but no numerals. |
| `wp-013.webp` | One friendly tropical fish in side profile with fins and tail visible. |
| `wp-014.webp` | One blooming sunflower on a green stem with two leaves. |
| `wp-015.webp` | One complete acoustic guitar with body, sound hole, neck, pegs, and strings visible. |
| `wp-016.webp` | One detached family house with roof, door, and windows visible. |
| `wp-017.webp` | One full moon sphere with visible craters. |
| `wp-018.webp` | One sharpened yellow wooden pencil with graphite tip and pink eraser. |
| `wp-019.webp` | One modern lace-up sneaker in side profile. |
| `wp-020.webp` | One healthy broadleaf tree with full crown, trunk, and roots visible. |

## Runtime processing

Output PNG bawaan ImageGen dikonversi secara mekanis melalui PHP GD menjadi WebP 768×768 kualitas 82. File runtime berada di `public/assets/prompts`; ukuran masing-masing sekitar 23–99 KB. Output sumber tetap tersimpan di folder generated images Codex dan tidak diperlukan saat runtime aplikasi.
