export type StudioGame = 'pick-a-side' | 'word-pull' | 'word-search' | 'arcade' | 'language-lab' | 'question-bank' | 'mystery-board'
export type StudioSection = 'dashboard' | 'games' | 'reports' | 'settings' | 'game-access'

export const STUDIO_GAME_ACCESS = {
  'language-lab': 'language-lab',
  arcade: 'arcade',
  'word-pull': 'duel-rasi-word-pull',
  'pick-a-side': 'pick-a-side-camera-quiz',
  'word-search': 'cari-kata',
  'question-bank': 'live-tournament',
  'mystery-board': 'mystery-board',
} as const satisfies Record<StudioGame, import('../games/game-visibility').ManagedGame>

export const STUDIO_GAMES = [
  { id: 'language-lab', name: 'SpeakQuest', tag: 'Speaking · Listening', description: 'Buat latihan dengar dan bicara dengan level bertahap, respons percakapan, serta pembahasan.', icon: 'mic', launch: '/?game=language-lab' },
  { id: 'arcade', name: 'Arcade', tag: '12 jenis · Campuran', description: 'Campurkan Tebak Audio, Memory, kuis, Cari Kata, susun kalimat, urutkan, label diagram, dan sort tabel dalam satu putaran.', icon: 'game', launch: '/?game=arcade&view=play' },
  { id: 'mystery-board', name: 'Mystery Board', tag: 'Kuis · Proyektor', description: 'Siapkan preset papan, periksa kebutuhan Bank Soal, dan buka hasil sesi kelas.', icon: 'grid', launch: '/?game=mystery-board' },
  { id: 'word-pull', name: 'Word Pull', tag: 'Kosakata · Tim', description: 'Tebak gambar, adu cepat mengetik, dan tarik kemenangan bersama tim.', icon: 'users', launch: '/?view=host&online=1' },
  { id: 'pick-a-side', name: 'Pick A Side', tag: 'Kuis · Gerak', description: 'Dua pilihan, satu jawaban. Ubah kuis kelas menjadi petualangan penuh gerak.', icon: 'run', launch: '/?view=host&game=pick-a-side-camera-quiz' },
  { id: 'word-search', name: 'Cari Kata', tag: 'Kosakata · Mandiri', description: 'Susun kata bahasa Inggris atau materi lainnya, lalu temukan semuanya di papan huruf.', icon: 'search', launch: '/?game=cari-kata&view=play' },
] as const

export function readStudioLocation(): { section: StudioSection; game: StudioGame } {
  const params = new URLSearchParams(window.location.search)
  const section = params.get('section')
  const game = params.get('game')
  return {
    section: section === 'reports' ? 'reports' : section === 'game-access' ? 'game-access' : section === 'settings' ? 'settings' : section === 'dashboard' ? 'dashboard' : params.has('game') || params.has('pack') || section === 'games' ? 'games' : 'dashboard',
    game: game === 'question-bank' ? game : STUDIO_GAMES.find((item) => item.id === game)?.id ?? 'pick-a-side',
  }
}

export function writeStudioLocation(section: StudioSection, game: StudioGame) {
  const url = new URL(window.location.href)
  url.searchParams.set('view', 'studio')
  url.searchParams.delete('pack')
  for (const key of ['report', 'bank', 'tab', 'kind']) url.searchParams.delete(key)
  if (section === 'games') { url.searchParams.set('game', game); url.searchParams.delete('section') }
  else { url.searchParams.set('section', section); url.searchParams.delete('game') }
  const index = (window.history.state?.studioIndex ?? 0) + 1
  window.history.pushState({ studioIndex: index }, '', `${url.pathname}${url.search}${url.hash}`)
  return index
}
