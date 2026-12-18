import { Icon } from '../../ui/Icon'
import { ARCADE_ARENAS, type ArcadeArena } from './arena'
import './arcade-arena.css'

export function ArcadeArenaPicker({ value, onChange }: { value: ArcadeArena; onChange: (arena: ArcadeArena) => void }) {
  return <div className="am-arena-picker" role="group" aria-label="Pilih arena permainan">
    <div className="am-arena-heading"><span><Icon name="spark" />PILIH CARA MAIN</span><small>Pilih suasana dulu, baru cari tantangannya.</small></div>
    <div className="am-arena-options">{ARCADE_ARENAS.map(arena => <button type="button" key={arena.id} className={`am-arena-option am-arena-${arena.id}`} aria-label={arena.label} aria-pressed={value === arena.id} onClick={() => { if (value !== arena.id) onChange(arena.id) }}>
      <span className="am-arena-orbit" aria-hidden="true" />
      <span className="am-arena-icon"><Icon name={arena.icon} /></span>
      <span className="am-arena-copy"><small>{arena.tag}</small><strong>{arena.label}</strong><span>{arena.description}</span></span>
      <span className="am-arena-selected" aria-hidden="true"><Icon name={value === arena.id ? 'check' : 'chevronRight'} /></span>
      {value === arena.id && <span key={arena.id} className="am-arena-flash" aria-hidden="true" />}
    </button>)}</div>
    <details className="am-arena-guide">
      <summary><Icon name="help" /><span>Bingung pilih mode? Lihat panduan singkat</span><Icon name="chevronDown" /></summary>
      <ul>
        <li><strong>Mau menantang kecepatan?</strong><span>Pilih <b>Sprint</b> — satu timer untuk seluruh paket, soal lanjut otomatis, pembahasan dibuka di akhir.</span></li>
        <li><strong>Ingin jeda tiap babak?</strong><span>Pilih <b>Per Babak</b> — timer terpisah per babak dan kamu yang menekan lanjut.</span></li>
        <li><strong>Ingin membaca pembahasan tiap soal?</strong><span>Pilih <b>Belajar</b> — jawab per soal, lihat pembahasan, lalu lanjut.</span></li>
        <li><strong>Belum tahu paketnya?</strong><span>Biarkan <b>Semua Arena</b> untuk melihat seluruh tantangan yang tersedia.</span></li>
      </ul>
    </details>
  </div>
}
