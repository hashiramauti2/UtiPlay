export type GameCapability = 'host' | 'controller' | 'realtime' | 'audio' | 'camera' | 'fullscreen' | 'solo'
export type GameMode = 'arcade' | 'classroom-action' | 'battle' | 'live-arena' | 'language-lab'

export type GamePresentation = {
  category: string
  badge: string
  duration: string
  players: string
  device: string
  theme: 'duel-rasi' | 'pick-a-side' | 'mystery-board' | 'word-search' | 'arcade' | 'live-arena'
}

export type GameDefinition = {
  mode: GameMode
  slug: string
  version: string
  displayName: string
  description: string
  launchPath: string
  capabilities: readonly GameCapability[]
  protocolVersion: string
  presentation: GamePresentation
  load: () => Promise<unknown>
}

export const gameRegistry: readonly GameDefinition[] = [
  {
    slug: 'duel-rasi-word-pull',
    mode: 'classroom-action',
    version: '0.1.0',
    displayName: 'Duel Rasi: Word Pull',
    description: 'Tarik Word Star bersama tim dengan jawaban kosakata yang tepat.',
    launchPath: '?view=host&online=1',
    capabilities: ['host', 'controller', 'realtime', 'audio', 'fullscreen'],
    protocolVersion: 'word-pull.v1',
    presentation: {
      category: 'Kosakata & kolaborasi',
      badge: 'Duel tim',
      duration: '10–15 menit',
      players: '2 tim',
      device: 'Host + ponsel tim',
      theme: 'duel-rasi',
    },
    load: () => import('./word-pull/game-definition'),
  },
  {
    slug: 'pick-a-side-camera-quiz',
    mode: 'classroom-action',
    version: '1.0.0',
    displayName: 'Pick A Side',
    description: 'Jawab dengan bergerak ke sisi A atau B di depan kamera kelas.',
    launchPath: '?game=pick-a-side-camera-quiz&view=host',
    capabilities: ['host', 'realtime', 'audio', 'camera', 'fullscreen'],
    protocolVersion: 'pick-a-side.v1',
    presentation: {
      category: 'Gerak & pilihan cepat',
      badge: 'Seluruh kelas',
      duration: '8–12 menit',
      players: 'Seluruh kelas',
      device: 'Laptop + kamera opsional',
      theme: 'pick-a-side',
    },
    load: () => import('./pick-a-side/game-definition'),
  },
  {
    slug: 'mystery-board',
    mode: 'classroom-action',
    version: '1.0.0',
    displayName: 'Mystery Board',
    description: 'Undi petak, taklukkan bom, dan rebut poin tim dari satu layar proyektor.',
    launchPath: '?game=mystery-board',
    capabilities: ['host', 'audio', 'fullscreen'],
    protocolVersion: 'mystery-board.v1',
    presentation: {
      category: 'Kuis tim & strategi',
      badge: 'Rebut poin',
      duration: '10–20 menit',
      players: '2–4 tim',
      device: 'Satu layar proyektor',
      theme: 'mystery-board',
    },
    load: () => import('./papan-kuis/game-definition'),
  },
  {
    slug: 'cari-kata',
    mode: 'arcade',
    version: '1.0.0',
    displayName: 'Cari Kata',
    description: 'Jelajahi kotak huruf dan temukan kata-kata yang tersembunyi.',
    launchPath: '?game=cari-kata&view=play',
    capabilities: ['solo', 'audio', 'fullscreen'],
    protocolVersion: 'word-search.v1',
    presentation: {
      category: 'Kosakata & ketelitian',
      badge: 'Mandiri',
      duration: '3–10 menit',
      players: '1 pemain',
      device: 'HP atau laptop',
      theme: 'word-search',
    },
    load: () => import('./word-search/game-definition'),
  },
  {
    slug: 'arcade', version: '0.3.0', displayName: 'Arcade',
    mode: 'arcade',
    description: 'Cari Kata, Memory, Tebak Audio, dan kuis lainnya. Campurkan berbagai jenis permainan dalam satu putaran.',
    launchPath: '?game=arcade&view=play', capabilities: ['solo', 'audio', 'fullscreen'], protocolVersion: 'arcade.competitive.v1',
    presentation: { category: 'Tantangan berurutan', badge: 'Kejar Rekor', duration: '3–10 menit', players: '1 pemain', device: 'HP atau laptop', theme: 'arcade' },
    load: () => import('./arcade/game-definition'),
  },
  {
    slug: 'live-arena', mode: 'live-arena', version: '0.1.0', displayName: 'Live Arena',
    description: 'Live Quiz, Arcade Race, Battle Royale, dan Boss Raid untuk belajar bersama kelas.',
    launchPath: '?game=live-arena&view=host', capabilities: ['host', 'realtime', 'fullscreen'], protocolVersion: 'live-quiz.v1',
    presentation: { category: 'Kuis bersama guru', badge: 'Live Quiz', duration: 'Sesuai paket', players: 'Guru + peserta', device: 'Host + HP peserta', theme: 'live-arena' },
    load: () => import('./live-arena/game-definition'),
  },
  {
    slug: 'language-lab', mode: 'language-lab', version: '1.0.0', displayName: 'SpeakQuest',
    description: 'Latihan speaking dan listening bertahap dengan riwayat serta pembahasan setiap percobaan.',
    launchPath: '?game=language-lab', capabilities: ['solo', 'audio', 'fullscreen'], protocolVersion: 'language-lab.v1',
    presentation: { category: 'Bahasa Inggris', badge: 'Speaking & Listening', duration: 'Sesuai kecepatanmu', players: '1 pemain', device: 'HP atau laptop', theme: 'arcade' },
    load: () => import('./language-lab/LanguageLabPage'),
  },
  {
    slug: 'battle', mode: 'battle', version: '0.1.0', displayName: 'Battle',
    description: 'Tantangan 1v1 melalui PIN, lobby publik, atau pencarian lawan otomatis. Casual tanpa rating.',
    launchPath: '?game=battle', capabilities: ['realtime', 'fullscreen'], protocolVersion: 'battle-private.v1',
    presentation: { category: 'Versus pemain lain', badge: 'Casual', duration: 'Sesuai paket', players: '2 pemain', device: 'HP atau laptop', theme: 'live-arena' },
    load: () => import('./live-arena/game-definition'),
  },
]

export function getGame(slug: string): GameDefinition | undefined {
  return gameRegistry.find((game) => game.slug === slug)
}
