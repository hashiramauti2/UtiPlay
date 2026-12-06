import { QUESTION_LABELS, type QuestionType } from '../games/arcade/engine'
import { GameDialog } from '../games/shared/GameDialog'
import { Icon } from '../ui/Icon'
import { ARCADE_EDITOR_TYPES } from './arcade-editor-types'

export function ArcadeQuestionPalette({ onClose, onAdd, disabled, types }: { onClose: () => void; onAdd: (type: QuestionType) => void; disabled: boolean; types?: readonly QuestionType[] }) {
  const allowed = types ? (Object.entries(ARCADE_EDITOR_TYPES) as [QuestionType, typeof ARCADE_EDITOR_TYPES[QuestionType]][]).filter(([type]) => types.includes(type)) : Object.entries(ARCADE_EDITOR_TYPES) as [QuestionType, typeof ARCADE_EDITOR_TYPES[QuestionType]][]
  return <GameDialog title="Tambah soal" onClose={onClose}>
    <div className="arcade-type-picker">
      <p>{types ? 'Asesmen hanya mendukung pilihan ganda dan benar/salah.' : 'Campurkan beragam tantangan dalam satu paket. Pilih jenis soal untuk mulai mengedit.'}</p>
      {(['quiz', 'puzzle'] as const).map(family => <section key={family} aria-label={family === 'quiz' ? 'Kuis interaktif' : 'Kata dan puzzle'}>
        <h3>{family === 'quiz' ? 'Kuis interaktif' : 'Kata & puzzle'}</h3>
        <div className="arcade-type-grid">{allowed.filter(([, item]) => item.family === family).map(([type, item]) => <button type="button" key={type} data-type={type} aria-label={'Tambah soal ' + QUESTION_LABELS[type]} disabled={disabled} onClick={() => onAdd(type)}>
          <span className={'arcade-type-art arcade-type-' + type}><Icon name={item.icon} /></span>
          <strong>{QUESTION_LABELS[type]}</strong><span>{item.hint}</span><Icon name="plus" className="arcade-type-plus" />
        </button>)}</div>
      </section>)}
    </div>
  </GameDialog>
}
