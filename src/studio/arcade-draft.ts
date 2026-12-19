import { matchingTextLimit } from '../games/arcade/content'
import { validateArcadePack, type ArcadePack, type ArcadeQuestion, type HotspotSpot, type Pair, type QuestionType } from '../games/arcade/engine'
import type { Difficulty } from '../games/word-search/engine'
import type { ArcadeCover } from '../games/arcade/covers'
import type { ArcadeFlow, ArcadeAssessmentConfig, ArcadeMissionConfig } from '../games/arcade/content'
import type { ArcadeBankQuota, ArcadePackSave } from '../services/arcade-api'
import { SAMPLE_AUDIO_URL } from '../games/arcade/audio-source'

export type ArcadeQuestionDraft = {
  id: string; type: QuestionType; title: string; seconds: number; difficulty: Difficulty; words: string
  pairs: string; prompt: string; options: string; answer: number; truth: boolean | null; imageUrl: string; imageAlt: string; audioUrl: string
  sentence: string; distractors: string; groups: string; items: string[]; spots: HotspotSpot[]; stageStart?: boolean; stageSeconds?: number; explanation?: string
  pairRefs: Pair[]; groupRefs: { id: string; title: string }[]
  speechText?: string; speechVoice?: string
}
export type ArcadeDraft = { id: string; revision: number; title: string; description: string; subject?: string; cover?: ArcadeCover; flow?: ArcadeFlow | null; assessment?: ArcadeAssessmentConfig | null; mission?: ArcadeMissionConfig | null; question_banks?: ArcadeBankQuota[] | null; questions: ArcadeQuestionDraft[]; archived_questions?: ArcadeQuestionDraft[] }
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
  return { id: crypto.randomUUID(), type, title: 'Tantangan baru', seconds: 30, difficulty: 'easy', words: '', pairs: '|\n|', prompt: '', options: '\n\n\n', answer: -1, truth: null, audioUrl: '', imageUrl: '', imageAlt: '', sentence: '', distractors: '', groups: '|\n|', items: ['', ''], spots: [], pairRefs: [], groupRefs: [] }
}
export function questionDraftOf(question: ArcadeQuestion): ArcadeQuestionDraft {
  const draft = { ...newArcadeQuestion(question.type), id: question.id, title: question.title, seconds: question.seconds, stageStart: question.stageStart, stageSeconds: question.stageSeconds, explanation: question.explanation }
  switch (question.type) {
    case 'word-search': return { ...draft, difficulty: question.difficulty, words: question.words.join('\n') }
    case 'memory': case 'matching': return { ...draft, pairs: question.pairs.map((p) => `${p.left}|${p.right}`).join('\n'), pairRefs: question.pairs }
    case 'multiple-choice': case 'image-quiz': case 'audio-quiz': return { ...draft, prompt: question.prompt, options: question.options.join('\n'), answer: question.answer, imageUrl: question.imageUrl ?? draft.imageUrl, imageAlt: question.imageAlt ?? draft.imageAlt, audioUrl: question.audioUrl ?? (question.type === 'audio-quiz' ? SAMPLE_AUDIO_URL : '') }
    case 'true-false': return { ...draft, prompt: question.prompt, truth: question.answer, imageUrl: question.imageUrl ?? draft.imageUrl, imageAlt: question.imageAlt ?? draft.imageAlt }
    case 'scramble': return { ...draft, sentence: question.tokens.join(' ') }
    case 'fill': return { ...draft, sentence: question.sentence, distractors: question.distractors.join('\n') }
    case 'grouping': return { ...draft, groups: question.groups.map((g) => `${g.title}|${g.items.join(', ')}`).join('\n'), groupRefs: question.groups.map((g) => ({ id: g.id, title: g.title })) }
    case 'ordering': return { ...draft, prompt: question.prompt, items: [...question.items] }
    case 'hotspot': return { ...draft, prompt: question.prompt, imageUrl: question.imageUrl, imageAlt: question.imageAlt, spots: question.spots.map((spot) => ({ ...spot })) }
  }
}
export function draftOf(pack: ArcadePackSave): ArcadeDraft {
  return {
    ...pack,
    questions: pack.questions.map(questionDraftOf),
    archived_questions: (pack.archived_questions ?? []).map(question => {
      const defaults = newArcadeQuestion(question.type)
      const fields = Object.entries(question).map(([key, value]) => [
        key, value ?? (typeof defaults[key as keyof ArcadeQuestionDraft] === 'string' ? '' : undefined),
      ]).filter(([, value]) => value !== undefined)
      return { ...defaults, ...Object.fromEntries(fields) }
    }),
  }
}
export function arcadeBankTotal(quotas: ArcadeBankQuota[]): number {
  return quotas.reduce((total, quota) => total + quota.count, 0)
}

export function studioPackOf(draft: ArcadeDraft, allowEmpty = false, options?: { preview?: boolean }): ArcadePackSave {
  const archive = { archived_questions: draft.archived_questions ?? [] }
  const quotas = draft.question_banks
  if (!quotas) return { ...packOf(draft, allowEmpty, options), ...archive }

  if (!quotas.length) throw new Error('Tambahkan minimal satu Bank Soal.')
  if (quotas.some(quota => !Number.isInteger(quota.count) || quota.count < 1)) throw new Error('Isi jumlah soal yang diambil dari setiap bank.')
  if (arcadeBankTotal(quotas) > 50) throw new Error('Jumlah soal dari Bank Soal maksimal 50 per putaran.')

  return { ...validateArcadePack({ ...draft, questions: [] }, true, options), question_banks: quotas, ...archive }
}

export function packOf(draft: ArcadeDraft, allowEmpty = false, options?: { preview?: boolean }): ArcadePack {
  for (const [index, question] of draft.questions.entries()) {
    const promptLimit = question.type === 'image-quiz' || question.type === 'audio-quiz' ? 240 : 500
    if (['multiple-choice', 'image-quiz', 'audio-quiz', 'true-false', 'ordering', 'hotspot'].includes(question.type) && question.prompt.trim().length > promptLimit) {
      throw new Error(`Soal ${index + 1}: pertanyaan maksimal ${promptLimit} karakter agar tetap nyaman dibaca.`)
    }
    const optionLimit = question.type === 'image-quiz' || question.type === 'audio-quiz' ? 120 : 200
    if (['multiple-choice', 'image-quiz', 'audio-quiz'].includes(question.type) && question.options.split(/\r?\n/).some(option => option.trim().length > optionLimit)) {
      throw new Error(`Soal ${index + 1}: setiap pilihan jawaban maksimal ${optionLimit} karakter.`)
    }
    if (question.type !== 'matching' && question.type !== 'memory') continue
    const pairs = question.pairs.split(/\r?\n/)
    const limit = matchingTextLimit(pairs.length)
    if (pairs.some(pair => pair.split('|').some(side => side.trim().length > limit))) {
      throw new Error(`Soal ${index + 1}: ${pairs.length} pasangan maksimal ${limit} karakter per sisi. Ringkas kalimat atau kurangi jumlah pasangan.`)
    }
  }
  if (!allowEmpty && !draft.questions.length) throw new Error('Tambahkan minimal satu soal sebelum menyimpan atau mencoba paket.')
  return validateArcadePack({ ...draft, questions: draft.questions.map((q) => {
    const base = { id: q.id, type: q.type, title: q.title, seconds: q.seconds, stageStart: q.stageStart, stageSeconds: q.stageSeconds, explanation: q.explanation }
    const reserved = new Set([...q.pairRefs, ...q.groupRefs].map((item) => item.id))
    const nextId = (prefix: string) => { let id = prefix; while (reserved.has(id)) id += '-new'; reserved.add(id); return id }
    switch (q.type) {
      case 'word-search': return { ...base, difficulty: q.difficulty, words: words(q.words) }
      case 'memory': case 'matching': return { ...base, pairs: lines(q.pairs).map((line, index) => { const [rawLeft, ...rawRight] = line.split('|'); const left = rawLeft.trim(); const right = rawRight.join('|').trim(); return { id: q.pairRefs.find((p) => p.left === left && p.right === right)?.id ?? nextId(`pair-${index + 1}`), left, right } }) }
      case 'multiple-choice': case 'image-quiz': case 'audio-quiz': {
        const hasImage = q.imageUrl.trim() !== ''
        return { ...base, prompt: q.prompt, options: arcadeChoiceRows(q.options).map((option) => option.trim()), answer: q.answer, ...(q.type === 'image-quiz' || q.type === 'multiple-choice' && hasImage ? { imageUrl: q.imageUrl.trim(), imageAlt: q.imageAlt } : {}), ...(q.type === 'audio-quiz' ? { audioUrl: q.audioUrl } : {}) }
      }
      case 'true-false': {
        const hasImage = q.imageUrl.trim() !== ''
        return { ...base, prompt: q.prompt, answer: q.truth, ...(hasImage ? { imageUrl: q.imageUrl.trim(), imageAlt: q.imageAlt } : {}) }
      }
      case 'scramble': return { ...base, tokens: q.sentence.trim().split(/\s+/).filter(Boolean) }
      case 'fill': return { ...base, sentence: q.sentence, distractors: words(q.distractors) }
      case 'grouping': return { ...base, groups: lines(q.groups).map((line, index) => { const [rawTitle, ...items] = line.split('|'); const title = rawTitle.trim(); return { id: q.groupRefs.find((group) => group.title === title)?.id ?? nextId(`group-${index + 1}`), title, items: words(items.join('|')) } }) }
      case 'ordering': return { ...base, prompt: q.prompt, items: q.items.map((item) => item.trim()) }
      case 'hotspot': return { ...base, prompt: q.prompt, imageUrl: q.imageUrl.trim(), imageAlt: q.imageAlt, spots: q.spots.map((spot) => ({ id: spot.id, label: spot.label, x: spot.x, y: spot.y })) }
    }
  }) }, allowEmpty, options)
}
