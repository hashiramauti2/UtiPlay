import { Icon } from '../../ui/Icon'
import type { ArcadeRun } from './engine'

type Props = { run: ArcadeRun; now: number; disabled?: boolean; enabled?: boolean; onUse: () => void }

export function ArcadePowerUps({ run, now, disabled = false, enabled = true, onUse }: Props) {
  const question = run.pack.questions[run.index]
  const peeking = run.peekUntil !== null && run.peekUntil > now
  let label = 'Bantuan tersimpan'
  let detail = 'Charge tersimpan untuk Cari Kata, Memory, Pilihan Ganda, Tebak Gambar, atau Matching.'
  let unavailable = true
  switch (question.type) {
    case 'word-search':
      label = 'Petunjuk Cari Kata'
      unavailable = !!run.wordHint && !run.found.includes(run.wordHint.word)
      detail = unavailable ? `Huruf awal ${run.wordHint!.word} ditandai. Temukan kata ini sebelum memakai petunjuk lagi.` : 'Tandai huruf awal satu kata yang belum ditemukan.'
      break
    case 'memory':
      label = 'Intip Memory'
      unavailable = peeking || run.opened.length > 0 || run.revealUntil !== null && run.revealUntil > now
      detail = peeking ? 'Semua kartu terbuka sebentar. Amati letak pasangannya.' : run.opened.length > 0 ? 'Selesaikan pasangan kartu yang sedang terbuka dahulu.' : 'Buka semua kartu sebentar. Timer tetap berjalan.'
      break
    case 'multiple-choice': case 'image-quiz':
      label = '50:50'
      unavailable = question.options.length <= 2 || run.eliminatedChoices.length > 0
      detail = run.eliminatedChoices.length > 0 ? '50:50 sudah dipakai pada soal ini.' : question.options.length <= 2 ? 'Soal ini sudah memiliki dua pilihan. Charge tetap tersimpan.' : 'Sisakan dua pilihan, termasuk jawaban benar. Sekali per soal.'
      break
    case 'matching':
      label = 'Bantu Matching'
      unavailable = run.found.length >= question.pairs.length
      detail = 'Hubungkan satu pasangan yang belum ditemukan.'
      break
  }
  if (!enabled) return <p className="am-power-legacy">Aturan versi ini belum memakai power-up.</p>
  const canUse = !disabled && run.phase === 'playing' && run.charges > 0 && !unavailable
  return <section className={`am-power-ups${peeking ? ' is-peeking' : ''}`} aria-label="Streak dan power-up">
    <div className="am-power-row"><div className="am-power-counts" aria-live="polite" aria-atomic="true"><span className="am-streak"><Icon name="spark" /><span>Streak <strong>{run.streak}/3</strong></span></span><span className="am-charge"><Icon name="bolt" /><span><strong>{run.charges}</strong> / 3 charge</span></span></div><button type="button" className="ui-button am-power-button" disabled={!canUse} onClick={onUse} aria-describedby="arcade-power-detail"><Icon name="bolt" />{label}<span>1 charge</span></button></div>
    <p id="arcade-power-detail" className="am-power-detail">{detail}</p><p className="am-power-rule">3 soal tuntas berturut-turut = 1 charge. Maksimal 3.</p>
  </section>
}
