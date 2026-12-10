import { useState } from 'react'
import { Icon } from '../../ui/Icon'
import { GameDialog } from '../shared/GameDialog'
import { ArcadeStage } from './ArcadeStage'
import { ArcadeSprintReady, type ArcadeReadyVariant } from './ArcadeSprintReady'
import { ArcadeCoverArt } from './ArcadeCoverArt'
import { coverStyle, defaultArcadeCover } from './covers'
import { ARCADE_PRACTICE_PACKS, FLOW_LABELS, QUESTION_LABELS, practicePackLabel, totalUnits, unitLabel, type ArcadePack } from './content'
import './arcade-practice.css'
import { ArcadeTargetHint } from './ArcadeTrainingTarget'

export function ArcadePracticeIntro({ pack, onStart, onBack, backLabel, onChooseSample }: {
  pack: ArcadePack; onStart: () => void; onBack: () => void; backLabel: string; onChooseSample?: (pack: ArcadePack) => void
}) {
  const [dialog, setDialog] = useState<'packs' | 'contents' | null>(null)
  const [readyOpen, setReadyOpen] = useState(false)
  const cover = pack.cover ?? defaultArcadeCover(pack.id)
  const kinds = new Set(pack.questions.map((question) => question.type)).size
  const readyVariant: ArcadeReadyVariant = pack.flow?.mode === 'sprint' ? 'sprint' : pack.flow?.mode === 'learn' ? 'learn' : pack.flow?.mode === 'staged' ? 'staged' : 'classic'
  return <ArcadeStage label="Latihan Arcade" onBack={onBack} backLabel={backLabel}>
    <section className={`am-launch am-practice-launch${pack.title.length > 70 ? ' am-launch-long-title' : ''}`} aria-label="Siap latihan">
      <div className="am-launch-hero">
        <div className={`am-launch-art am-challenge-${coverStyle(cover).tone}`} aria-hidden="true">
          <span className="am-art-orbit" /><ArcadeCoverArt cover={cover} />
          <span className="am-art-spark am-art-spark-one"><Icon name="star" /></span>
          <span className="am-art-spark am-art-spark-two"><Icon name="bolt" /></span>
        </div>
        <div className="am-launch-title">
          <span className="am-stage-eyebrow">Latihan <span>·</span> {kinds} jenis <span>·</span> {pack.questions.length} soal</span>
          <h1>{pack.title}</h1>
        </div>
      </div>
      <div className="am-launch-copy">
        <ArcadeTargetHint total={pack.questions.length} />
        {pack.description && <p className="am-practice-description">{pack.description}</p>}
        <div className="am-launch-actions">
          <button type="button" className="am-launch-play" onClick={() => setReadyOpen(true)}><Icon name="play" />Mulai putaran</button>
          <button type="button" className="am-stage-secondary" onClick={() => setDialog('contents')}><Icon name="layers" />Isi latihan</button>
          {onChooseSample && <button type="button" className="am-stage-secondary" onClick={() => setDialog('packs')}><Icon name="refresh" />Ganti paket</button>}
        </div>
        <p className="am-practice-note">{onChooseSample ? 'Main tanpa akun. ' : ''}Skor latihan tidak masuk peringkat.</p>
      </div>
    </section>
    {readyOpen && <ArcadeSprintReady variant={readyVariant} countdown={pack.flow?.mode === 'sprint'} seconds={pack.flow?.seconds ?? 0} questions={pack.questions.length} onCancel={() => setReadyOpen(false)} onStart={onStart} />}
    {dialog === 'packs' && <GameDialog title="Pilih paket latihan" onClose={() => setDialog(null)}>
      <div className="am-practice-packs">{ARCADE_PRACTICE_PACKS.map((sample) => <button key={sample.key} type="button" aria-pressed={sample.pack.id === pack.id} onClick={() => { setDialog(null); onChooseSample?.(sample.pack) }}>
        <ArcadeCoverArt cover={sample.pack.cover} /><span><strong>{practicePackLabel(sample.pack)}</strong><small>{sample.caption}</small></span><Icon name={sample.pack.id === pack.id ? 'check' : 'chevronRight'} />
      </button>)}</div>
    </GameDialog>}
    {dialog === 'contents' && <GameDialog title="Isi latihan" onClose={() => setDialog(null)}>
      <p>{pack.flow && pack.flow.mode !== 'learn'
        ? `${FLOW_LABELS[pack.flow.mode]} · ${pack.flow.seconds} detik ${pack.flow.mode === 'staged' ? 'per babak' : 'total'}. Tiga jawaban tuntas beruntun memberi +${pack.flow.bonusSeconds} detik, maksimal +${pack.flow.bonusCapSeconds} detik. Pembahasan dibuka di akhir.`
        : 'Selesaikan tantangan sebelum waktunya habis. Setelah setiap soal, lihat jawaban lalu lanjut ke soal berikutnya.'}</p>
      <ol className="am-round-list" aria-label="Urutan soal">{pack.questions.map((question, index) => <li key={question.id}><span className="am-number">{index + 1}</span><div><strong>{question.title}</strong><p>{QUESTION_LABELS[question.type]} · {totalUnits(question)} {unitLabel(question)} · {question.seconds} detik</p></div></li>)}</ol>
    </GameDialog>}
  </ArcadeStage>
}
