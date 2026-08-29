# Phase 2 — Asset Inventory

Tanggal pencatatan: 28 Agustus 2026  
Status: aset konsep terpilih untuk prototype visual Cosmic Guardians

## Mascot assets

| Asset | Karakter | Master | Runtime asset | Ukuran runtime | Status penggunaan |
|---|---|---|---|---:|---|
| Aurora Cosmic Guardian v1 | Rubah penjaga nebula; cerdas, sigap, suportif | `art/source/aurora-cosmic-guardian-master.png` | `public/assets/mascots/aurora-cosmic-guardian-v1.png` | tinggi 640 px | Host Arena dan Controller Aurora |
| Solar Cosmic Guardian v1 | Singa penjaga matahari; berani, hangat, suportif | `art/source/solar-cosmic-guardian-master.png` | `public/assets/mascots/solar-cosmic-guardian-v1.png` | tinggi 640 px | Host Arena dan Controller Solar |

Kedua file runtime mempertahankan kanal alpha dan diekspor ulang menggunakan `tools/Export-Mascots.ps1`. File master tidak dimuat oleh aplikasi.

## Ownership dan provenance

- Dibuat khusus untuk UtiPlay melalui built-in OpenAI ImageGen pada 28 Agustus 2026.
- Pengarah kreatif/pemilik proyek: pemilik repo UtiPlay.
- Tidak memakai logo, karakter berlisensi pihak ketiga, stock art, atau font tertanam.
- Tidak ada atribusi pihak ketiga yang diperlukan pada prototype ini.
- Penggunaan rilis tetap tunduk pada ketentuan layanan akun yang digunakan untuk menghasilkan aset dan review final pemilik produk.

## Prompt set

### Aurora

> Use case: stylized-concept. Asset type: transparent PNG game mascot for the UtiPlay classroom game Duel Rasi: Word Pull. Create Aurora, a premium cosmic guardian mascot shaped as a friendly nebula fox. Genuinely transparent background, isolated character only. One full-body fox guardian in a confident three-quarter standing pose, large readable silhouette, pointed ears, fluffy comet-like tail, alert warm expression, compact proportions suitable for students age 13–15. Polished 2D game illustration, crisp cel shading with subtle soft gradients, modern educational game quality, cute but not childish, readable at 96 pixels. Luminous aurora rim light, clever and encouraging. Cyan, electric blue, blue-violet, small white star highlights. Centered full body, generous transparent padding, no cropped ears or tail. No text, logo, frame, weapon, extra character, or watermark.

### Solar

> Use case: stylized-concept. Asset type: transparent PNG game mascot for the UtiPlay classroom game Duel Rasi: Word Pull. Create Solar, a premium cosmic guardian mascot shaped as a friendly sun lion. Genuinely transparent background, isolated character only. One full-body lion guardian in a confident mirrored three-quarter standing pose, large readable silhouette, rounded solar-flare mane, expressive encouraging face, compact proportions suitable for students age 13–15. Polished 2D game illustration, crisp cel shading with subtle soft gradients, modern educational game quality, cute but not childish, readable at 96 pixels, matching the visual language of a cyan-violet nebula fox counterpart. Warm radiant rim light, brave and welcoming. Warm gold, amber, coral, small cream-white star highlights. Centered full body, generous transparent padding, no cropped mane or paws. No text, logo, frame, weapon, extra character, or watermark.

## Phase 2 visual contract

- **Theme:** Cosmic Guardians.
- **Aurora:** cyan–violet, nebula, quick-thinking.
- **Solar:** gold–coral, solar flare, courageous.
- **Shared silhouette rule:** still recognizable at controller-avatar size.
- **Competitive object:** Word Star with two colored Energy Ribbons; no literal rope.
- **Age tone:** expressive and friendly without preschool styling.

