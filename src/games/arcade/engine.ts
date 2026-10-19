import { createPuzzle, matchSelection, shuffled, type Cell, type Puzzle } from '../word-search/engine'
import { fillParts, groupItems, totalUnits, validateArcadePack, type ArcadePack, type ArcadeQuestion, type QuestionType } from './content'
export * from './content'

export const ARCADE_RULESET = 'arcade.practice.v4'
export const WORD_BONUS_MS = 10_000
export type RoundResult = { questionId: string; questionType: QuestionType; title: string; status: 'complete' | 'timeout' | 'incorrect'; found: number; total: number; score: number; remainingMs: number; powerUpsUsed?: number }
export type ArcadeEvent = { sequence: number; at: number; round: number; type: 'start' | 'found' | 'pause' | 'resume' | 'complete' | 'timeout' | 'next' | 'finish' | 'flip' | 'miss' | 'answer' | 'arrange' | 'fill' | 'hint' | 'incorrect' | 'power-up'; word?: string; cells?: Cell[]; values?: number[]; item?: string }
export type MemoryCard = { pairId: string; text: string }
export type ArcadeAssistState = {
  streak: number; charges: number; powerUpsUsed: number; roundPowerUpsUsed: number
  wordHint: { word: string; cell: Cell } | null; peekUntil: number | null; eliminatedChoices: number[]
}
export type ArcadeRun = ArcadeAssistState & {
  pack: ArcadePack; seed: number; ruleset: typeof ARCADE_RULESET; puzzles: (Puzzle | null)[]; decks: MemoryCard[][]; orders: number[][]
  phase: 'ready' | 'playing' | 'paused' | 'round-result' | 'finished'; index: number
  found: string[]; remainingMs: number; deadline: number | null; results: RoundResult[]; events: ArcadeEvent[]
  opened: number[]; revealUntil: number | null; arrangement: number[]; fill: (number | null)[]; hintUsed: boolean
}
export type ChallengeCommand =
  | { kind: 'word'; start: Cell; end: Cell }
  | { kind: 'flip'; index: number }
  | { kind: 'choice'; index: number }
  | { kind: 'truth'; value: boolean }
  | { kind: 'match'; left: string; right: string }
  | { kind: 'group'; item: string; group: string }
  | { kind: 'arrange'; order: number[] }
  | { kind: 'fill'; values: (number | null)[] }
  | { kind: 'hint' }
  | { kind: 'power-up' }

export function seededRandom(seed: number) {
  let value = seed >>> 0
  return () => { value += 0x6d2b79f5; let result = Math.imul(value ^ value >>> 15, 1 | value); result ^= result + Math.imul(result ^ result >>> 7, 61 | result); return ((result ^ result >>> 14) >>> 0) / 4294967296 }
}
function emptyRound(q: ArcadeQuestion) { return { found: [] as string[], opened: [] as number[], revealUntil: null, arrangement: [] as number[], fill: q.type === 'fill' ? fillParts(q.sentence).answers.map(() => null) : [], hintUsed: false, roundPowerUpsUsed: 0, wordHint: null, peekUntil: null, eliminatedChoices: [] as number[] } }
export function createArcadeRun(input: ArcadePack, seed = crypto.getRandomValues(new Uint32Array(1))[0]): ArcadeRun {
  const pack = validateArcadePack(input)
  const random = seededRandom(seed)
  const puzzles = pack.questions.map((q) => q.type === 'word-search' ? createPuzzle(q.words, q.difficulty, random) : null)
  const decks = pack.questions.map((q) => q.type === 'memory' ? shuffled(q.pairs.flatMap((pair) => [{ pairId: pair.id, text: pair.left }, { pairId: pair.id, text: pair.right }]), random) : [])
  const orders = pack.questions.map((q) => {
    const count = q.type === 'multiple-choice' || q.type === 'image-quiz' ? q.options.length : q.type === 'scramble' ? q.tokens.length : q.type === 'fill' ? fillParts(q.sentence).answers.length + q.distractors.length : q.type === 'matching' ? q.pairs.length : q.type === 'grouping' ? groupItems(q).length : 0
    const order = shuffled(Array.from({ length: count }, (_, i) => i), random)
    return q.type === 'scramble' && order.every((value, index) => value === index) ? [...order.slice(1), order[0]] : order
  })
  return { pack, seed, ruleset: ARCADE_RULESET, puzzles, decks, orders, phase: 'ready', index: 0, remainingMs: pack.questions[0].seconds * 1000, deadline: null, results: [], events: [], streak: 0, charges: 0, powerUpsUsed: 0, ...emptyRound(pack.questions[0]) }
}
function event(run: ArcadeRun, type: ArcadeEvent['type'], at: number, extra: Partial<Pick<ArcadeEvent, 'word' | 'cells' | 'values' | 'item'>> = {}): ArcadeRun {
  return { ...run, events: [...run.events, { sequence: run.events.length + 1, at, round: run.index, type, ...extra }] }
}
export function remainingTime(run: ArcadeRun, now: number): number { return run.deadline === null ? run.remainingMs : Math.max(0, run.deadline - now) }
function finishRound(run: ArcadeRun, status: RoundResult['status'], at: number): ArcadeRun {
  const question = run.pack.questions[run.index]
  const remainingMs = remainingTime(run, at)
  const partial = ['word-search', 'memory', 'matching', 'grouping'].includes(question.type)
  const rawScore = status === 'complete' ? 100 + Math.floor(remainingMs / 1000) * 10 : status === 'timeout' && partial ? Math.floor(100 * run.found.length / totalUnits(question)) : 0
  const result: RoundResult = { questionId: question.id, questionType: question.type, title: question.title, status, found: run.found.length, total: totalUnits(question), remainingMs, score: Math.max(0, rawScore - (run.hintUsed ? 50 : 0)), powerUpsUsed: run.roundPowerUpsUsed }
  const completedStreak = status === 'complete' ? run.streak + 1 : 0
  const earnedCharge = completedStreak >= 3
  return event({ ...run, remainingMs, deadline: null, phase: 'round-result', results: [...run.results, result], streak: earnedCharge ? 0 : completedStreak, charges: Math.min(3, run.charges + (earnedCharge ? 1 : 0)), peekUntil: null }, status, at)
}
export function tickArcade(run: ArcadeRun, now: number): ArcadeRun {
  if (run.phase !== 'playing') return run
  if (run.deadline !== null && now >= run.deadline) return finishRound(run, 'timeout', run.deadline)
  let current = run.revealUntil !== null && now >= run.revealUntil ? { ...run, opened: [], revealUntil: null } : run
  if (current.peekUntil !== null && now >= current.peekUntil) current = { ...current, peekUntil: null }
  return current
}
export function startArcadeRound(run: ArcadeRun, now: number): ArcadeRun {
  return run.phase !== 'ready' ? run : event({ ...run, phase: 'playing', deadline: now + run.remainingMs }, 'start', now)
}
function award(run: ArcadeRun, id: string, now: number, bonusMs = 0, extra: Partial<Pick<ArcadeEvent, 'word' | 'cells'>> = {}): ArcadeRun {
  if (run.found.includes(id)) return run
  const next = event({ ...run, found: [...run.found, id], deadline: run.deadline! + bonusMs }, 'found', now, { item: id, ...extra })
  return next.found.length === totalUnits(next.pack.questions[next.index]) ? finishRound(next, 'complete', now) : next
}
export function selectArcadeWord(run: ArcadeRun, start: Cell, end: Cell, now: number): ArcadeRun {
  const current = tickArcade(run, now)
  const puzzle = current.puzzles[current.index]
  if (current.phase !== 'playing' || current.pack.questions[current.index].type !== 'word-search' || !puzzle) return current
  const placement = matchSelection(puzzle, start, end)
  if (!placement || current.found.includes(placement.word)) return current
  return award({ ...current, wordHint: current.wordHint?.word === placement.word ? null : current.wordHint }, placement.word, now, WORD_BONUS_MS, { word: placement.word, cells: placement.cells })
}
function activatePowerUp(run: ArcadeRun, now: number): ArcadeRun {
  if (run.charges < 1) return run
  const q = run.pack.questions[run.index]
  const spent = (state: ArcadeRun) => event({ ...state, charges: run.charges - 1, powerUpsUsed: run.powerUpsUsed + 1, roundPowerUpsUsed: run.roundPowerUpsUsed + 1 }, 'power-up', now, { item: q.type })
  switch (q.type) {
    case 'word-search': {
      if (run.wordHint) return run
      const placement = run.puzzles[run.index]?.placements.find((candidate) => !run.found.includes(candidate.word))
      return placement ? spent({ ...run, wordHint: { word: placement.word, cell: { ...placement.cells[0] } } }) : run
    }
    case 'memory':
      return run.opened.length === 0 && run.revealUntil === null && run.peekUntil === null ? spent({ ...run, peekUntil: now + 1500 + 300 * q.pairs.length }) : run
    case 'multiple-choice': case 'image-quiz': {
      if (q.options.length <= 2 || run.eliminatedChoices.length > 0) return run
      const distractors = q.options.flatMap((_, index) => index !== q.answer ? [index] : [])
      const helpRandom = seededRandom(run.seed ^ run.index ^ 0x5050a11d)
      const keptWrong = distractors[Math.floor(helpRandom() * distractors.length)]
      return spent({ ...run, eliminatedChoices: q.options.flatMap((_, index) => index !== q.answer && index !== keptWrong ? [index] : []) })
    }
    case 'matching': {
      const pair = q.pairs.find((candidate) => !run.found.includes(candidate.id))
      return pair ? award(spent(run), pair.id, now, 3000) : run
    }
    default: return run
  }
}
export function applyChallenge(run: ArcadeRun, command: ChallengeCommand, now: number): ArcadeRun {
  const current = tickArcade(run, now)
  if (current.phase !== 'playing') return current
  const q = current.pack.questions[current.index]
  switch (command.kind) {
    case 'word': return selectArcadeWord(current, command.start, command.end, now)
    case 'flip': {
      if (q.type !== 'memory' || current.peekUntil !== null || current.opened.length >= 2 || !Number.isInteger(command.index)) return current
      const deck = current.decks[current.index]
      const card = deck[command.index]
      if (!card || current.found.includes(card.pairId) || current.opened.includes(command.index)) return current
      const opened = [...current.opened, command.index]
      const next = event({ ...current, opened }, 'flip', now, { values: opened })
      if (opened.length < 2) return next
      return deck[opened[0]].pairId === card.pairId ? award({ ...next, opened: [] }, card.pairId, now, 5000) : event({ ...next, revealUntil: now + 900 }, 'miss', now)
    }
    case 'choice': {
      if ((q.type !== 'multiple-choice' && q.type !== 'image-quiz') || !Number.isInteger(command.index) || command.index < 0 || command.index >= q.options.length || current.eliminatedChoices.includes(command.index)) return current
      const next = event(current, 'answer', now, { values: [command.index] })
      return command.index === q.answer ? award(next, 'answer', now) : finishRound(next, 'incorrect', now)
    }
    case 'truth': {
      if (q.type !== 'true-false' || typeof command.value !== 'boolean') return current
      const next = event(current, 'answer', now, { values: [Number(command.value)] })
      return command.value === q.answer ? award(next, 'answer', now) : finishRound(next, 'incorrect', now)
    }
    case 'match': {
      if (q.type !== 'matching' || !q.pairs.some((pair) => pair.id === command.left) || !q.pairs.some((pair) => pair.id === command.right) || current.found.includes(command.left) || current.found.includes(command.right)) return current
      return command.left === command.right ? award(current, command.left, now, 3000) : event(current, 'miss', now)
    }
    case 'group': {
      if (q.type !== 'grouping') return current
      const item = groupItems(q).find((item) => item.id === command.item)
      if (!item || current.found.includes(item.id) || !q.groups.some((group) => group.id === command.group)) return current
      return item.groupId === command.group ? award(current, item.id, now) : event(current, 'miss', now, { item: item.id })
    }
    case 'arrange': {
      if (q.type !== 'scramble' || command.order.length > q.tokens.length || new Set(command.order).size !== command.order.length || command.order.some((index) => !Number.isInteger(index) || index < 0 || index >= q.tokens.length)) return current
      const next = event({ ...current, arrangement: [...command.order] }, 'arrange', now, { values: [...command.order] })
      if (command.order.length !== q.tokens.length) return next
      return command.order.every((index, position) => q.tokens[index] === q.tokens[position]) ? award(next, 'sentence', now) : event(next, 'miss', now)
    }
    case 'fill': {
      if (q.type !== 'fill') return current
      const answers = fillParts(q.sentence).answers
      const bank = [...answers, ...q.distractors]
      const used = command.values.filter((index): index is number => index !== null)
      if (command.values.length !== answers.length || new Set(used).size !== used.length || used.some((index) => !Number.isInteger(index) || index < 0 || index >= bank.length)) return current
      const next = event({ ...current, fill: [...command.values] }, 'fill', now, { values: command.values.map((value) => value ?? -1) })
      if (used.length !== answers.length) return next
      return command.values.every((index, position) => bank[index!].trim().toLocaleLowerCase() === answers[position].trim().toLocaleLowerCase()) ? award(next, 'sentence', now) : event(next, 'miss', now)
    }
    case 'hint': return q.type === 'image-quiz' && !current.hintUsed ? event({ ...current, hintUsed: true }, 'hint', now) : current
    case 'power-up': return activatePowerUp(current, now)
  }
}
export function pauseArcade(run: ArcadeRun, now: number): ArcadeRun {
  const current = tickArcade(run, now)
  return current.phase !== 'playing' ? current : event({ ...current, phase: 'paused', remainingMs: remainingTime(current, now), deadline: null }, 'pause', now)
}
export function resumeArcade(run: ArcadeRun, now: number): ArcadeRun {
  if (run.phase !== 'paused') return run
  const pausedAt = run.events.at(-1)!.at
  return event({ ...run, phase: 'playing', deadline: now + run.remainingMs, peekUntil: run.peekUntil === null ? null : run.peekUntil + now - pausedAt }, 'resume', now)
}
export function nextArcadeRound(run: ArcadeRun, now: number): ArcadeRun {
  if (run.phase !== 'round-result') return run
  if (run.index + 1 === run.pack.questions.length) return event({ ...run, phase: 'finished' }, 'finish', now)
  const index = run.index + 1
  return startArcadeRound(event({ ...run, index, phase: 'ready', remainingMs: run.pack.questions[index].seconds * 1000, deadline: null, ...emptyRound(run.pack.questions[index]) }, 'next', now), now)
}
