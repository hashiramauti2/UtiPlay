import type { CSSProperties } from 'react'
import { Icon } from '../../ui/Icon'
import { ArcadeQuestionImage } from './ArcadeQuestionImage'
import { ArcadeChoiceCard } from './ArcadeChoiceCard'
import { ArcadePrompt } from './ArcadePrompt'
import type { ArcadeRun, ChallengeCommand, ChoiceQuestion } from './engine'

export function ArcadeImageQuiz({ question, run, onAction }: { question: ChoiceQuestion; run: ArcadeRun; onAction: (command: ChallengeCommand) => void }) {
  const order = run.orders[run.index]
  const longAnswers = question.options.some((text) => text.length > 48)
  const blur = `blur(${run.hintUsed ? 5 : 18}px)`
  const imageSource = question.imageUrl ?? ''
  return <div className={`am-choice-challenge has-image iq-challenge${longAnswers ? ' iq-long-answers' : ''}${question.prompt.length > 180 ? ' iq-long-prompt' : ''}`} style={{ '--mc-count': order.length, '--mc-rows': Math.ceil(order.length / 2) } as CSSProperties}>
    <ArcadeQuestionImage key={imageSource} source={imageSource} alt={question.imageAlt} title="Amati gambar" blur={blur}
      controls={ready => <button type="button" className="ui-button am-image-clue" disabled={run.hintUsed || !ready} onClick={() => onAction({ kind: 'hint' })}><Icon name="bolt" />{run.accuracyScoring ? run.hintUsed ? 'Petunjuk dipakai' : 'Buka petunjuk' : run.hintUsed ? 'Petunjuk dipakai · −50 poin' : 'Buka petunjuk · −50 poin'}</button>} />
    <div className="iq-question"><ArcadePrompt text={question.prompt} className="iq-prompt" /></div>
    <div role="group" aria-label="Pilihan jawaban" className="ap-choice-options mc-options iq-options">
      {order.map((index, position) => <ArcadeChoiceCard key={index} text={question.options[index]} letter={String.fromCharCode(65 + position)} position={position} eliminated={run.eliminatedChoices.includes(index)} onChoose={() => onAction({ kind: 'choice', index })} />)}
    </div>
    <aside className="iq-help"><Icon name="help" /><div><p>Kenali gambar yang diburamkan, lalu pilih jawaban yang benar.</p><small>{run.accuracyScoring ? 'Petunjuk tersedia. Waktu tetap berjalan.' : 'Petunjuk mengurangi 50 poin dari hasil soal.'}</small></div></aside>
  </div>
}
