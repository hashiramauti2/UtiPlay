import type { QuestionType } from '../games/arcade/engine'
import type { IconName } from '../ui/Icon'

export const ARCADE_EDITOR_TYPES: Record<QuestionType, { icon: IconName; hint: string; family: 'quiz' | 'puzzle' }> = {
  'multiple-choice': { icon: 'check', hint: 'Pilih satu jawaban dari 2–4 pilihan.', family: 'quiz' },
  'true-false': { icon: 'shield', hint: 'Satu pernyataan, dua kemungkinan.', family: 'quiz' },
  'image-quiz': { icon: 'monitor', hint: 'Kenali gambar di balik efek buram.', family: 'quiz' },
  'audio-quiz': { icon: 'volume', hint: 'Dengarkan audio, lalu pilih jawaban.', family: 'quiz' },
  'word-search': { icon: 'search', hint: 'Temukan kata di dalam papan huruf.', family: 'puzzle' },
  memory: { icon: 'grid', hint: 'Balik kartu dan temukan pasangannya.', family: 'puzzle' },
  matching: { icon: 'refresh', hint: 'Hubungkan dua sisi yang cocok.', family: 'puzzle' },
  scramble: { icon: 'layers', hint: 'Susun kata menjadi kalimat yang benar.', family: 'puzzle' },
  fill: { icon: 'plus', hint: 'Lengkapi bagian kalimat yang kosong.', family: 'puzzle' },
  grouping: { icon: 'studio', hint: 'Tempatkan item ke kategori yang tepat.', family: 'puzzle' },
  ordering: { icon: 'arrowRight', hint: 'Susun item menjadi urutan yang benar.', family: 'puzzle' },
  hotspot: { icon: 'scan', hint: 'Pasang label pada titik di gambar atau diagram.', family: 'puzzle' },
}
