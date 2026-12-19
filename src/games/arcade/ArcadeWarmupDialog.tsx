import { useLayoutEffect, useRef, useState } from 'react'
import { Icon, type IconName } from '../../ui/Icon'
import { GameDialog } from '../shared/GameDialog'
import { ArcadeCoverArt } from './ArcadeCoverArt'
import { ARCADE_TYPE_PRACTICES, QUESTION_LABELS, type ArcadePracticeSample, type QuestionType } from './content'
import './arcade-warmup.css'

const practiceIcons: Record<QuestionType, IconName> = {
  'word-search': 'search', memory: 'grid', 'multiple-choice': 'check',
  'image-quiz': 'monitor', scramble: 'layers', matching: 'refresh',
  fill: 'plus', grouping: 'layers', 'true-false': 'shield', 'audio-quiz': 'volume',
  ordering: 'arrowRight', hotspot: 'scan',
}

export function ArcadeWarmupDialog({ onClose, onPractice }: { onClose: () => void; onPractice: (sample: ArcadePracticeSample) => void }) {
  const [showTypes, setShowTypes] = useState(false)
  const typesHeading = useRef<HTMLHeadingElement>(null)
  const typesButton = useRef<HTMLButtonElement>(null)
  const previousView = useRef(showTypes)
  useLayoutEffect(() => {
    if (previousView.current === showTypes) return
    previousView.current = showTypes
    typesButton.current?.closest('.game-dialog-body')?.scrollTo({ top: 0 })
    typesHeading.current?.closest('.game-dialog-body')?.scrollTo({ top: 0 })
    if (showTypes) typesHeading.current?.focus({ preventScroll: true })
    else typesButton.current?.focus({ preventScroll: true })
  }, [showTypes])

  return <GameDialog title="Pemanasan dulu?" onClose={onClose} footer={<div className="am-warmup-footer"><p><Icon name="shield" />Tanpa akun · Tidak masuk leaderboard</p><a href="/?game=cari-kata&view=play">Buka Cari Kata mandiri<Icon name="arrowUpRight" /></a></div>}>
    <div className="am-warmup-panel">
      {showTypes ? <>
        <button type="button" className="am-warmup-back" onClick={() => setShowTypes(false)}><Icon name="arrowLeft" />Pilihan pemanasan</button>
        <h3 ref={typesHeading} tabIndex={-1}>Pilih jenis soal</h3>
        <p className="am-warmup-intro">Coba satu jenis untuk mengenal cara mainnya.</p>
        <div className="am-warmup-types" role="group" aria-label="Latihan per jenis soal">{ARCADE_TYPE_PRACTICES.map((sample) => <button key={sample.key} type="button" data-type={sample.key} onClick={() => onPractice(sample.key)} aria-label={`Latihan ${QUESTION_LABELS[sample.key]}`}><span className="am-warmup-type-icon"><Icon name={practiceIcons[sample.key]} /></span><span>{QUESTION_LABELS[sample.key]}</span><Icon name="chevronRight" /></button>)}</div>
        <div className="am-warmup-extra"><span>Suka mencari kata?</span><button type="button" onClick={() => onPractice('words')}>Jelajah Kata · 3 papan<Icon name="arrowRight" /></button></div>
      </> : <>
        <p className="am-warmup-intro">Kenali cara mainnya sebelum menaklukkan tantangan.</p>
        <div className="am-warmup-choices">
          <button type="button" className="am-warmup-choice am-warmup-mixed" aria-label="Soal campuran" onClick={() => onPractice('mixed')}><span className="am-warmup-choice-art"><ArcadeCoverArt cover={{ preset: 'controller' }} /><span className="am-warmup-chip"><Icon name="spark" />{ARCADE_TYPE_PRACTICES.length} jenis</span></span><strong>Soal campuran</strong><span>Beragam jenis soal dalam satu putaran latihan.</span><span className="am-warmup-choice-action">Langsung coba<Icon name="arrowRight" /></span></button>
          <button ref={typesButton} type="button" className="am-warmup-choice" aria-label="Pilih jenis soal" onClick={() => setShowTypes(true)}><span className="am-warmup-choice-art"><ArcadeCoverArt cover={{ preset: 'cards' }} /><span className="am-warmup-chip"><Icon name="grid" />Satu jenis</span></span><strong>Pilih jenis soal</strong><span>Kenali satu jenis soal, lalu coba sesukamu.</span><span className="am-warmup-choice-action">Lihat pilihan<Icon name="chevronRight" /></span></button>
        </div>
      </>}
    </div>
  </GameDialog>
}
