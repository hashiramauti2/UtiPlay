import { Icon, type IconName } from '../../ui/Icon'

export type LiveArenaMode = 'live-quiz' | 'arcade-race' | 'battle-royale' | 'boss-raid'

interface LiveModeMeta {
  id: LiveArenaMode
  tag: string
  label: string
  subtitle: string
  recommendation: string
  ruleCapsule: string
  icon: IconName
  color: string
  rgb: string
}

const LIVE_ARENA_MODES: LiveModeMeta[] = [
  {
    id: 'arcade-race',
    tag: 'BALAPAN MANDIRI',
    label: 'Arcade Race',
    subtitle: 'Mulai serentak, melaju sendiri secepatnya. Live leaderboard!',
    recommendation: 'Paling pas untuk 3–5 siswa (party) atau sekelas.',
    ruleCapsule: '⚡ Soal tuntas dapat 100 poin + 10 poin/detik sisa. Bonus waktu puzzle (+10s Cari Kata, +5s Memory). Peserta melaju mandiri tanpa menunggu giliran.',
    icon: 'rocket',
    color: '#38d9f5',
    rgb: '56 217 245',
  },
  {
    id: 'battle-royale',
    tag: 'SURVIVAL 3 NYAWA',
    label: 'Battle Royale',
    subtitle: 'Setiap siswa dibekali 3 nyawa. Siapa yang bertahan terakhir?',
    recommendation: 'Tegang & kompetitif untuk kelompok kecil atau sekelas.',
    ruleCapsule: '👑 Mulai dengan 3 nyawa. Salah atau waktu habis = -1 nyawa. Peserta gugur tetap bisa lanjut latihan tanpa mengubah papan kompetitif.',
    icon: 'crown',
    color: '#ffc83b',
    rgb: '255 200 59',
  },
  {
    id: 'boss-raid',
    tag: 'KERJA SAMA KELAS',
    label: 'Boss Raid',
    subtitle: 'Keroyokan! Semua jawaban benar jadi damage kalahkan Boss.',
    recommendation: 'Gotong royong sekelas mengikis HP Boss bersama.',
    ruleCapsule: '🛡️ Mode kooperatif (bukan saling lawan). Jawaban benar digabung menjadi damage mengikis HP Boss. Menang bersama sebagai tim!',
    icon: 'shield',
    color: '#34d399',
    rgb: '52 211 153',
  },
  {
    id: 'live-quiz',
    tag: 'PANDUAN GURU',
    label: 'Live Quiz',
    subtitle: 'Format klasik: Guru memandu buka soal, kunci, dan pembahasan.',
    recommendation: 'Kuis formal kelas per nomor ala Kahoot.',
    ruleCapsule: '📋 1.000 poin benar + bonus kecepatan hingga 500. Guru mengontrol ritme: kunci jawaban, buka pembahasan, lalu lanjut ke soal berikutnya.',
    icon: 'monitor',
    color: '#a5b4fc',
    rgb: '165 180 252',
  },
]

export function LiveArenaModePicker({
  value,
  disabled = false,
  onChange,
}: {
  value: LiveArenaMode
  disabled?: boolean
  onChange: (mode: LiveArenaMode) => void
}) {
  const current = LIVE_ARENA_MODES.find(m => m.id === value) ?? LIVE_ARENA_MODES[0]

  return (
    <div className="live-mode-picker" role="group" aria-label="Pilih mode sesi Live Arena">
      <div className="live-mode-picker-header">
        <div className="live-mode-heading-copy">
          <span className="live-mode-heading-tag"><Icon name="spark" />PILIH CARA MAIN</span>
          <p className="live-mode-heading-sub">Satu paket materi, empat mode permainan seru</p>
        </div>
        {/* Hidden or accessible select for backward compatibility & automated E2E tests */}
        <div className="live-mode-select-wrap">
          <label htmlFor="live-mode" className="sr-only">Mode sesi</label>
          <select
            id="live-mode"
            aria-label="Mode sesi"
            value={value}
            disabled={disabled}
            onChange={event => onChange(event.target.value as LiveArenaMode)}
            className="live-mode-native-select"
          >
            <option value="live-quiz">Live Quiz · Guru memandu tiap soal</option>
            <option value="arcade-race">Arcade Race · Siswa maju sendiri</option>
            <option value="battle-royale">Battle Royale · Tiga nyawa</option>
            <option value="boss-raid">Boss Raid · Kerja sama kelas</option>
          </select>
        </div>
      </div>

      <div className="live-mode-cards-grid">
        {LIVE_ARENA_MODES.map(modeItem => {
          const isSelected = value === modeItem.id
          return (
            <button
              type="button"
              key={modeItem.id}
              className={`live-mode-card live-mode-${modeItem.id}`}
              style={{
                ['--mode-color' as string]: modeItem.color,
                ['--mode-rgb' as string]: modeItem.rgb,
              }}
              aria-pressed={isSelected}
              disabled={disabled}
              onClick={() => {
                if (value !== modeItem.id) onChange(modeItem.id)
              }}
            >
              <span className="live-mode-card-orbit" aria-hidden="true" />
              <div className="live-mode-card-header">
                <span className="live-mode-card-icon">
                  <Icon name={modeItem.icon} />
                </span>
                <span className="live-mode-card-tag">{modeItem.tag}</span>
                <span className="live-mode-card-status" aria-hidden="true">
                  <Icon name={isSelected ? 'check' : 'chevronRight'} />
                </span>
              </div>
              <div className="live-mode-card-body">
                <strong>{modeItem.label}</strong>
                <p>{modeItem.subtitle}</p>
                <span className="live-mode-card-rec">{modeItem.recommendation}</span>
              </div>
            </button>
          )
        })}
      </div>

      <div
        className="live-mode-capsule"
        style={{
          ['--mode-color' as string]: current.color,
          ['--mode-rgb' as string]: current.rgb,
        }}
        role="status"
        aria-live="polite"
      >
        <div className="live-mode-capsule-badge">
          <Icon name={current.icon} />
          <span>{current.label}</span>
        </div>
        <p className="live-mode-capsule-text">{current.ruleCapsule}</p>
      </div>
    </div>
  )
}
