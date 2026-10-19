import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { Icon } from '../../ui/Icon'
import { ReadMore, TextButton } from './ArenaContent'
import type { ArcadeRun, ChallengeCommand, ChoiceQuestion } from './engine'

/** Fit the actual wrapped text, including loaded fonts, instead of guessing by character count. */
function useFitText(content: string) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const area = ref.current
    const text = area?.querySelector<HTMLElement>('[data-fit-text]')
    if (!area || !text) return
    const slot = text.parentElement?.classList.contains('ap-tile-text') ? text.parentElement : area
    let active = true
    const fit = () => {
      if (!active || !slot.clientWidth || !slot.clientHeight) return
      const max = parseFloat(getComputedStyle(area).getPropertyValue('--fit-max')) || 32
      let low = 6
      let high = max
      // The slot has a fixed, layout-owned size; only its child changes size.
      for (let step = 0; step < 9; step++) {
        const size = (low + high) / 2
        text.style.fontSize = `${size}px`
        if (text.scrollHeight <= slot.clientHeight && text.scrollWidth <= slot.clientWidth) low = size
        else high = size
      }
      text.style.fontSize = `${Math.ceil(low * 10) / 10}px`
      if (text.scrollHeight > slot.clientHeight || text.scrollWidth > slot.clientWidth) text.style.fontSize = `${Math.floor(low * 10) / 10}px`
    }
    const observer = new ResizeObserver(fit)
    observer.observe(area)
    fit()
    void document.fonts.ready.then(fit)
    return () => { active = false; observer.disconnect() }
  }, [content])
  return ref
}

function FittedChoice({ text, letter, position, eliminated, onChoose }: { text: string; letter: string; position: number; eliminated: boolean; onChoose: () => void }) {
  const ref = useFitText(text)
  return <div ref={ref} className="mc-answer-slot">
    <TextButton text={text} fitText className={`am-choice am-choice-opt-${position % 4}${eliminated ? ' is-eliminated' : ''}`} disabled={eliminated} aria-label={`${letter}: ${text}${eliminated ? ', dieliminasi oleh 50:50' : ''}`} onClick={onChoose}>
      <span className="ap-choice-letter" aria-hidden="true">{letter}</span>
    </TextButton>
  </div>
}

export function ArcadeMultipleChoice({ question, run, onAction }: { question: ChoiceQuestion; run: ArcadeRun; onAction: (command: ChallengeCommand) => void }) {
  const prompt = useFitText(question.prompt)
  const order = run.orders[run.index]
  return <div className={`am-choice-challenge mc-challenge${question.prompt.length > 180 ? ' mc-long-prompt' : ''}${question.options.some((text) => text.length > 80) ? ' mc-long-answers' : ''}${order.length === 2 ? ' mc-two-choices' : ''}`} style={{ '--mc-count': order.length } as CSSProperties}>
    <div className="mc-question-panel">
      <div className="mc-question-copy">
        <span className="mc-type"><Icon name="grid" />Multiple Choice</span>
        <div ref={prompt} className="ap-prompt mc-prompt"><p className="am-question-prompt" data-fit-text>{question.prompt}</p></div>
      </div>
      <img className="mc-mascot" src="/assets/mascots/arcade-reader-v1.webp" alt="" aria-hidden="true" width="256" height="256" />
      {question.prompt.length > 64 && <div className="mc-read-question"><ReadMore title="Pertanyaan" label="Baca soal">{question.prompt}</ReadMore></div>}
    </div>
    <div role="group" aria-label="Pilihan jawaban" className="ap-choice-options mc-options" style={{ '--mc-count': order.length, '--mc-rows': Math.ceil(order.length / 2) } as CSSProperties}>
      {order.map((index, position) => <FittedChoice key={index} text={question.options[index]} letter={String.fromCharCode(65 + position)} position={position} eliminated={run.eliminatedChoices.includes(index)} onChoose={() => onAction({ kind: 'choice', index })} />)}
    </div>
  </div>
}
