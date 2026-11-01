import { validateArcadePack, type ArcadePack, type ArcadeQuestion, type Pair, type QuestionType } from '../games/arcade/engine'
import type { Difficulty } from '../games/word-search/engine'
import type { ArcadeCover } from '../games/arcade/covers'
import type { ArcadeFlow } from '../games/arcade/content'
import { SAMPLE_AUDIO_URL } from '../games/arcade/audio-source'

export type ArcadeQuestionDraft = {
  id: string; type: QuestionType; title: string; seconds: number; difficulty: Difficulty; words: string
  pairs: string; prompt: string; options: string; answer: number; truth: boolean; imageUrl: string; imageAlt: string; audioUrl: string
  sentence: string; distractors: string; groups: string; stageStart?: boolean; stageSeconds?: number; explanation?: string
  pairRefs: Pair[]; groupRefs: { id: string; title: string }[]
  speechText?: string; speechVoice?: string
}
export type ArcadeDraft = { id: string; revision: number; title: string; description: string; cover?: ArcadeCover; flow?: ArcadeFlow | null; questions: ArcadeQuestionDraft[] }
export const lines = (value: string) => value.split(/\r?\n/).map((entry) => entry.trim()).filter(Boolean)
export const arcadeChoiceRows = (value: string) => value.split(/\r?\n/)
export function removeArcadeChoice(question: ArcadeQuestionDraft, index: number): Pick<ArcadeQuestionDraft, 'options' | 'answer'> {
  return { options: arcadeChoiceRows(question.options).filter((_, i) => i !== index).join('\n'), answer: question.answer === index ? -1 : question.answer > index ? question.answer - 1 : question.answer }
}
export function fillEditorSegments(sentence: string) {
  return Array.from(sentence.matchAll(/\*([^*]+)\*|([^*\s]+)|(\s+)/g), (match) => ({ text: match[1] ?? match[2] ?? match[3], answer: match[1] !== undefined, space: match[3] !== undefined }))
}
export function toggleFillAnswer(sentence: string, index: number): string {
  return fillEditorSegments(sentence).map((part, i) => {
    const answer = i === index && !part.space ? !part.answer : part.answer
    return answer ? `*${part.text}*` : part.text
  }).join('')
}
const words = (value: string) => value.split(/[,;\n]+/).map((entry) => entry.trim()).filter(Boolean)
export function newArcadeQuestion(type: QuestionType = 'word-search'): ArcadeQuestionDraft {
  return { id: crypto.randomUUID(), type, title: 'Tantangan baru', seconds: 30, difficulty: 'easy', words: 'BUMI\nLAUT\nHUTAN', pairs: 'Cat|Kucing\nDog|Anjing\nBird|Burung', prompt: type === 'audio-quiz' ? 'Berapa bunyi yang kamu dengar?' : type === 'true-false' ? 'Bumi mengelilingi Matahari.' : type === 'image-quiz' ? 'Logo aplikasi apakah ini?' : 'Manakah bahasa Inggris dari buku?', options: type === 'audio-quiz' ? 'Dua\nTiga\nEmpat\nLima' : type === 'image-quiz' ? 'UtiPlay\nUtiClass\nKalkulator\nKamera' : 'Book\nChair\nTable\nDoor', answer: type === 'audio-quiz' ? 1 : 0, truth: true, audioUrl: SAMPLE_AUDIO_URL, imageUrl: '/assets/brand/utiplay-icon.png', imageAlt: 'Maskot robot biru', sentence: type === 'fill' ? 'I *go* to *school* every day.' : 'I love learning English', distractors: 'eat, house', groups: 'Hewan|Kucing, Anjing\nBuah|Apel, Pisang', pairRefs: [], groupRefs: [] }
}
export function questionDraftOf(question: ArcadeQuestion): ArcadeQuestionDraft {
  const draft = { ...newArcadeQuestion(question.type), id: question.id, title: question.title, seconds: question.seconds, stageStart: question.stageStart, stageSeconds: question.stageSeconds, explanation: question.explanation }
  switch (question.type) {
    case 'word-search': return { ...draft, difficulty: question.difficulty, words: question.words.join('\n') }
    case 'memory': case 'matching': return { ...draft, pairs: question.pairs.map((p) => `${p.left}|${p.right}`).join('\n'), pairRefs: question.pairs }
    case 'multiple-choice': case 'image-quiz': case 'audio-quiz': return { ...draft, prompt: question.prompt, options: question.options.join('\n'), answer: question.answer, imageUrl: question.imageUrl ?? draft.imageUrl, imageAlt: question.imageAlt ?? draft.imageAlt, audioUrl: question.audioUrl ?? SAMPLE_AUDIO_URL }
    case 'true-false': return { ...draft, prompt: question.prompt, truth: question.answer }
    case 'scramble': return { ...draft, sentence: question.tokens.join(' ') }
    case 'fill': return { ...draft, sentence: question.sentence, distractors: question.distractors.join('\n') }
    case 'grouping': return { ...draft, groups: question.groups.map((g) => `${g.title}|${g.items.join(', ')}`).join('\n'), groupRefs: question.groups.map((g) => ({ id: g.id, title: g.title })) }
  }
}
export function draftOf(pack: ArcadePack): ArcadeDraft { return { ...pack, questions: pack.questions.map(questionDraftOf) } }
export function packOf(draft: ArcadeDraft): ArcadePack {
  return validateArcadePack({ ...draft, questions: draft.questions.map((q) => {
    const base = { id: q.id, type: q.type, title: q.title, seconds: q.seconds, stageStart: q.stageStart, stageSeconds: q.stageSeconds, explanation: q.explanation }
    const reserved = new Set([...q.pairRefs, ...q.groupRefs].map((item) => item.id))
    const nextId = (prefix: string) => { let id = prefix; while (reserved.has(id)) id += '-new'; reserved.add(id); return id }
    switch (q.type) {
      case 'word-search': return { ...base, difficulty: q.difficulty, words: words(q.words) }
      case 'memory': case 'matching': return { ...base, pairs: lines(q.pairs).map((line, index) => { const [rawLeft, ...rawRight] = line.split('|'); const left = rawLeft.trim(); const right = rawRight.join('|').trim(); return { id: q.pairRefs.find((p) => p.left === left && p.right === right)?.id ?? nextId(`pair-${index + 1}`), left, right } }) }
      case 'multiple-choice': case 'image-quiz': case 'audio-quiz': return { ...base, prompt: q.prompt, options: arcadeChoiceRows(q.options).map((option) => option.trim()), answer: q.answer, ...(q.type === 'image-quiz' ? { imageUrl: q.imageUrl.trim(), imageAlt: q.imageAlt } : {}), ...(q.type === 'audio-quiz' ? { audioUrl: q.audioUrl } : {}) }
      case 'true-false': return { ...base, prompt: q.prompt, answer: q.truth }
      case 'scramble': return { ...base, tokens: q.sentence.trim().split(/\s+/).filter(Boolean) }
      case 'fill': return { ...base, sentence: q.sentence, distractors: words(q.distractors) }
      case 'grouping': return { ...base, groups: lines(q.groups).map((line, index) => { const [rawTitle, ...items] = line.split('|'); const title = rawTitle.trim(); return { id: q.groupRefs.find((group) => group.title === title)?.id ?? nextId(`group-${index + 1}`), title, items: words(items.join('|')) } }) }
    }
  }) })
}
