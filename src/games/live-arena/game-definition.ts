export const liveArenaGame = { slug: 'live-arena', protocolVersion: 'live-quiz.v1' } as const
export const battleGame = { slug: 'battle', protocolVersion: 'battle-private.v1' } as const
export const RACE_PROJECTOR_SCENE = '/assets/live-arena/race-projector-scene.svg'

export type LiveArenaMode = 'live-quiz' | 'arcade-race' | 'battle-royale' | 'boss-raid'

export const LIVE_MODE_LABELS: Record<LiveArenaMode, string> = {
  'arcade-race': 'Arcade Race',
  'battle-royale': 'Battle Royale',
  'boss-raid': 'Boss Raid',
  'live-quiz': 'Live Quiz',
}

export const CLASSROOM_RULES: Partial<Record<LiveArenaMode, string>> = {
  'battle-royale': 'Tiga nyawa. Salah atau tidak menjawab mengurangi satu nyawa saat pembahasan dibuka. Peserta gugur dapat menjawab sebagai latihan, tanpa menambah skor kompetitif. Satu survivor menang; saat soal habis, nyawa lalu skor menentukan pemenang. Nilai sama menjadi pemenang bersama. Jika semuanya gugur bersamaan, skor kompetitif menentukan hasil. Tanpa power-up; jeda guru berlaku untuk semua.',
  'boss-raid': 'Kerja sama kelas: satu jawaban benar menyumbang satu damage saat pembahasan dibuka. Target boss = pembulatan ke atas 60% dari jumlah peserta × jumlah soal, minimal satu; dibekukan saat mulai. Semua peserta mendapat waktu pada ronde yang sama. Kelas menang ketika target tercapai, atau boss bertahan saat soal habis/guru mengakhiri sesi. Tidak ada ranking versus atau power-up. Jeda guru berlaku untuk semua.',
}
