import { QUESTION_LABELS, type ArcadeQuestion } from './content'
import type { RoundResult } from './engine'
import { ArcadeAudioPlayer } from './ArcadeAudioPlayer'
import { arcadeImageAttributes } from './image-source'

export function AnswerReview({ question: q }: { question: ArcadeQuestion }) {
  let answer: string
  switch (q.type) {
    case 'multiple-choice': case 'image-quiz': case 'audio-quiz': answer = q.options[q.answer]; break
    case 'true-false': answer = q.answer ? 'Benar' : 'Salah'; break
    case 'scramble': answer = q.tokens.join(' '); break
    case 'fill': answer = q.sentence.replace(/\*/g, ''); break
    case 'word-search': answer = q.words.join(', '); break
    case 'memory': case 'matching': answer = q.pairs.map(p => `${p.left} → ${p.right}`).join(' · '); break
    case 'grouping': answer = q.groups.map(g => `${g.title}: ${g.items.join(', ')}`).join(' · '); break
  }
  const imageSource = 'imageUrl' in q ? q.imageUrl : ''
  const imageAlt = 'imageAlt' in q && q.imageAlt ? q.imageAlt : 'Ilustrasi soal'
  return <div className="am-answer-review">{imageSource && <img {...arcadeImageAttributes(imageSource)} alt={imageAlt} />}<p>Jawaban benar: <strong>{answer}</strong></p>{q.explanation && <p>{q.explanation}</p>}{q.type === 'audio-quiz' && <ArcadeAudioPlayer source={q.audioUrl ?? ''} label="Audio pembahasan" />}</div>
}

export function ArcadeReview({ questions, results }: { questions: ArcadeQuestion[]; results: RoundResult[] }) {
  return <ol className="am-review-list" aria-label="Pembahasan setiap soal">{questions.map((q, index) => {
    const result = results.find(item => item.questionId === q.id)
    return <li key={q.id}><span className="ws-eyebrow">Soal {index + 1} · {QUESTION_LABELS[q.type]}</span><h3>{q.title}</h3>
      {'prompt' in q && <p>{q.prompt}</p>}
      <p><strong>{result?.status === 'complete' ? 'Tuntas' : result?.status === 'incorrect' ? 'Belum tepat' : 'Waktu habis / belum selesai'}</strong> · +{result?.score ?? 0} poin{result && result.total > 1 ? ` · ${result.found}/${result.total} tuntas` : ''}</p>
      {result?.submitted && <p>Jawabanmu: <strong>{result.submitted}</strong></p>}
      <AnswerReview question={q} />
    </li>
  })}</ol>
}
