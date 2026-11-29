import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QuizBoardAudio } from '../games/papan-kuis/audio'
import { demoQuestions, type DemoQuestion } from '../games/papan-kuis/demo-questions'
import {
  advanceMatch, BOARD_SIZES, computeBombCount, createMatch, drawTile, getReserveRemaining,
  getStandings, getTurn, openSuddenDeathQuestion, resolveBombChoice, startRoundTwo,
  startSuddenDeath, submitAnswer, type Match, type MatchConfig,
} from '../games/papan-kuis/engine'
import { distributeStudentsToTeams, parseStudentRosterText } from '../games/papan-kuis/roster'

const fourTeamConfig: MatchConfig = {
  size: 12,
  risk: 'medium',
  turns: 3,
  rounds: 2,
  teams: [
    { name: 'Aurora', players: ['Alya', 'Faris', 'Gani'] },
    { name: 'Nova', players: ['Bima', 'Nisa', 'Raka'] },
    { name: 'Orbit', players: ['Citra', 'Damar', 'Sari'] },
    { name: 'Zenith', players: ['Eka', 'Hana', 'Joko'] },
  ],
}

const keepOrder = () => 0.9999

function advanceToBombChoiceOrQuestion(match: Match, now = 0): Match {
  const drawing = drawTile(match, now, false, keepOrder)
  if (drawing.phase.kind !== 'draw') throw new Error('Seharusnya mengundi petak')
  expect(drawing.phase.path.at(-1)).toBe(drawing.phase.tile)
  const reveal = advanceMatch(drawing, drawing.phase.until)
  if (reveal.phase.kind !== 'reveal') throw new Error('Seharusnya memperlihatkan petak')
  expect(advanceMatch(reveal, reveal.phase.until - 1)).toBe(reveal)
  expect(submitAnswer(reveal, 0, reveal.phase.until - 1)).toBe(reveal)
  return advanceMatch(reveal, reveal.phase.until)
}

function openNextQuestion(match: Match, now = 0) {
  const next = advanceToBombChoiceOrQuestion(match, now)
  if (next.phase.kind !== 'question') throw new Error(`Seharusnya membuka soal, dapat ${next.phase.kind}`)
  const tile = next.tiles[next.phase.tile]
  return { match: next, tile, index: next.phase.tile, until: next.phase.until }
}

function finishChecking(checking: Match): Match {
  if (checking.phase.kind !== 'checking') throw new Error('Seharusnya memeriksa jawaban')
  expect(advanceMatch(checking, checking.phase.until - 1)).toBe(checking)
  return advanceMatch(checking, checking.phase.until)
}

function fakeOscillator(currentTime: () => number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const oscillator = {
    type: 'sine',
    frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: vi.fn(),
    disconnect: vi.fn(),
    start: vi.fn(),
    onended: null as (() => void) | null,
    stop: vi.fn((at = currentTime()) => {
      clearTimeout(timer)
      timer = setTimeout(() => oscillator.onended?.(), Math.max(0, (at - currentTime()) * 1000))
    }),
  }
  return oscillator
}

function fakeNoiseSource(currentTime: () => number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const source = {
    buffer: null as AudioBuffer | null,
    connect: vi.fn(),
    disconnect: vi.fn(),
    start: vi.fn(),
    onended: null as (() => void) | null,
    stop: vi.fn((at = currentTime()) => {
      clearTimeout(timer)
      timer = setTimeout(() => source.onended?.(), Math.max(0, (at - currentTime()) * 1000))
    }),
  }
  return source
}

class FakeAudioContext {
  state: AudioContextState = 'running'
  sampleRate = 44100
  origin = Date.now()
  destination = {}
  oscillators: ReturnType<typeof fakeOscillator>[] = []
  noiseSources: ReturnType<typeof fakeNoiseSource>[] = []
  get currentTime() { return (Date.now() - this.origin) / 1000 }
  resume = vi.fn(async () => { this.state = 'running' })
  close = vi.fn(async () => { this.state = 'closed' })
  createGain = () => ({ gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn() })
  createBiquadFilter = () => ({ type: 'bandpass', frequency: { setValueAtTime: vi.fn() }, Q: { setValueAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn() })
  createBuffer = (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) })
  createBufferSource = () => {
    const source = fakeNoiseSource(() => this.currentTime)
    this.noiseSources.push(source)
    return source
  }
  createOscillator = () => {
    const oscillator = fakeOscillator(() => this.currentTime)
    this.oscillators.push(oscillator)
    return oscillator
  }
}

const settle = async () => { await Promise.resolve(); await Promise.resolve() }

describe('Papan Kuis Kejutan v0.3', () => {
  it('menyiapkan 50 soal unik serta kuota bom adil Babak 1 dan acak Babak 2', () => {
    expect(new Set(demoQuestions.map(question => question.prompt)).size).toBe(50)
    for (const question of demoQuestions) {
      expect(new Set(question.choices).size).toBe(4)
      expect(question.choices[question.answer]).toBeDefined()
    }
    expect(computeBombCount(20, 4, 'medium', 1)).toBe(4)
    expect(computeBombCount(20, 4, 'medium', 2)).toBe(10)
    expect(computeBombCount(12, 4, 'easy', 1)).toBe(0)

    for (const size of BOARD_SIZES) {
      const medium = createMatch({ ...fourTeamConfig, size }, keepOrder)
      const easy = createMatch({ ...fourTeamConfig, size, risk: 'easy' }, keepOrder)
      expect(medium.tiles).toHaveLength(size)
      expect(medium.tiles.filter(tile => tile.kind === 'bomb')).toHaveLength(computeBombCount(size, 4, 'medium', 1))
      expect(easy.tiles.every(tile => tile.kind === 'normal')).toBe(true)
    }
  })

  it('menerapkan skor bom hanya sekali, termasuk jika klik terlambat', () => {
    const first = openNextQuestion(createMatch(fourTeamConfig, keepOrder))
    expect(first.tile.kind).toBe('bomb')
    const checking = submitAnswer(first.match, first.tile.question.answer, first.until - 1)
    expect(checking.scores).toEqual([0, 0, 0, 0])
    expect(submitAnswer(checking, (first.tile.question.answer + 1) % 4, first.until)).toBe(checking)

    const correct = finishChecking(JSON.parse(JSON.stringify(checking)) as Match)
    const wrong = finishChecking(submitAnswer(first.match, (first.tile.question.answer + 1) % 4, first.until - 1))
    const late = submitAnswer(first.match, first.tile.question.answer, first.until)
    expect(correct.scores).toEqual([150, 0, 0, 0])
    expect(wrong.scores).toEqual([-50, 0, 0, 0])
    expect(correct.history[0]).toMatchObject({
      roundStage: 1, turn: 0, tile: 0, team: 0, ownerTeam: 0, thrownFrom: null, player: 'Alya', tileKind: 'bomb', outcome: 'correct', delta: 150,
    })
    expect(late.tiles[first.index].outcome).toMatchObject({ kind: 'timeout', choice: null, delta: -50 })
    expect(advanceMatch(first.match, first.until)).toEqual(late)
    expect(submitAnswer(correct, first.tile.question.answer, first.until - 1)).toBe(correct)
  })

  it('menjalankan Babak 1 Sapu Bersih dengan jatah bom sama rata tiap tim lalu jeda Babak 2', () => {
    let match = createMatch(fourTeamConfig, keepOrder)
    for (let turn = 0; turn < 12; turn += 1) {
      const opened = openNextQuestion(match, turn * 30_000)
      const rightChoice = opened.tile.question.answer
      match = finishChecking(submitAnswer(opened.match, rightChoice, opened.until - 100))
      if (match.phase.kind !== 'result') throw new Error('Seharusnya menampilkan hasil')
      match = advanceMatch(match, match.phase.until)
    }

    expect(match.phase.kind).toBe('round-break')
    expect(match.tiles.every(tile => Boolean(tile.outcome))).toBe(true)
    for (let teamIndex = 0; teamIndex < 4; teamIndex += 1) {
      const teamBombs = match.history.filter(entry => entry.team === teamIndex && entry.tileKind === 'bomb')
      expect(teamBombs).toHaveLength(1)
    }
    // Each team had 1 bomb (+150) + 2 normal (+100 +100) = 350 points
    expect(match.scores).toEqual([350, 350, 350, 350])
  })

  it('menjalankan Babak 2 Bom Misteri dan fitur Lempar Bom 1× per tim', () => {
    let match = createMatch(fourTeamConfig, keepOrder)
    for (let turn = 0; turn < 12; turn += 1) {
      const opened = openNextQuestion(match, turn * 30_000)
      match = finishChecking(submitAnswer(opened.match, opened.tile.question.answer, opened.until - 100))
      match = advanceMatch(match, 'until' in match.phase ? match.phase.until : 0)
    }
    expect(match.phase.kind).toBe('round-break')

    match = startRoundTwo(match, keepOrder)
    expect(match.roundStage).toBe(2)
    expect(match.throwsLeft).toEqual([1, 1, 1, 1])
    expect(match.tiles.filter(tile => tile.kind === 'bomb')).toHaveLength(6)

    // Turn 0 (team 0: Aurora) lands on tile 0 (bomb with keepOrder) -> enters bomb-choice
    const atChoice = advanceToBombChoiceOrQuestion(match, 400_000)
    expect(atChoice.phase.kind).toBe('bomb-choice')

    // Aurora throws bomb to next team (team 1: Nova), Nova answers WRONG -> Nova gets -50, Aurora keeps 350
    const thrownQuestion = resolveBombChoice(atChoice, 'throw', 401_000)
    expect(thrownQuestion.throwsLeft).toEqual([0, 1, 1, 1])
    expect(thrownQuestion.phase).toMatchObject({ kind: 'question', answeringTeam: 1, thrownFrom: 0 })
    if (thrownQuestion.phase.kind !== 'question') throw new Error('Expected question phase')
    const tile = thrownQuestion.tiles[thrownQuestion.phase.tile]
    const wrongChoice = (tile.question.answer + 1) % 4
    let settled = finishChecking(submitAnswer(thrownQuestion, wrongChoice, thrownQuestion.phase.until - 100))
    expect(settled.scores).toEqual([350, 300, 350, 350])
    expect(settled.history[0]).toMatchObject({ roundStage: 2, team: 1, ownerTeam: 0, thrownFrom: 0, outcome: 'wrong', delta: -50 })

    // Next turn still advances cleanly to team 1 (Nova); when Nova lands on a bomb and keeps it, gets +150
    if (settled.phase.kind !== 'result') throw new Error('Expected result phase')
    settled = advanceMatch(settled, settled.phase.until)
    expect(getTurn(settled).teamIndex).toBe(1)
    const novaChoice = advanceToBombChoiceOrQuestion(settled, 450_000)
    expect(novaChoice.phase.kind).toBe('bomb-choice')
    const novaKeep = resolveBombChoice(novaChoice, 'keep', 451_000)
    expect(novaKeep.throwsLeft).toEqual([0, 1, 1, 1])
    expect(novaKeep.phase).toMatchObject({ kind: 'question', answeringTeam: 1, thrownFrom: null })
    if (novaKeep.phase.kind !== 'question') throw new Error('Expected question phase')
    const novaTile = novaKeep.tiles[novaKeep.phase.tile]
    const novaResult = finishChecking(submitAnswer(novaKeep, novaTile.question.answer, novaKeep.phase.until - 100))
    expect(novaResult.scores).toEqual([350, 450, 350, 350])
  })

  it('memicu Sudden Death saat peringkat 1 seri di akhir babak hingga ada pemenang tunggal', () => {
    const sdConfig: MatchConfig = {
      size: 9,
      risk: 'easy',
      turns: 3,
      rounds: 1,
      teams: fourTeamConfig.teams.slice(0, 3),
    }
    let match = createMatch(sdConfig, keepOrder)
    for (let turn = 0; turn < 9; turn += 1) {
      const opened = openNextQuestion(match, turn * 30_000)
      match = finishChecking(submitAnswer(opened.match, opened.tile.question.answer, opened.until - 100))
      match = advanceMatch(match, 'until' in match.phase ? match.phase.until : 0)
    }

    expect(match.phase).toEqual({ kind: 'sudden-death-intro', tiedTeams: [0, 1, 2] })
    match = startSuddenDeath(match)
    expect(match.roundStage).toBe('sudden-death')

    // Cycle 1: Team 0 right (+100), Team 1 right (+100), Team 2 wrong (0) -> [0, 1] advance to Cycle 2
    for (let idx = 0; idx < 3; idx += 1) {
      const q = openSuddenDeathQuestion(match, 500_000 + idx * 30_000)
      if (q.phase.kind !== 'question' || !q.suddenDeathTile) throw new Error('Expected SD question')
      const answer = idx < 2 ? q.suddenDeathTile.question.answer : (q.suddenDeathTile.question.answer + 1) % 4
      match = finishChecking(submitAnswer(q, answer, q.phase.until - 100))
      if (match.phase.kind !== 'result') throw new Error('Expected SD result')
      match = advanceMatch(match, match.phase.until)
    }

    expect(match.phase.kind).toBe('waiting')
    expect(match.suddenDeath).toEqual({ teams: [0, 1], cursor: 0, cycle: 2, cycleTimeMs: [0, 0, 0] })

    // Cycle 2: Team 0 right (+100), Team 1 wrong (0) -> Team 0 wins!
    for (let idx = 0; idx < 2; idx += 1) {
      const q = openSuddenDeathQuestion(match, 600_000 + idx * 30_000)
      if (q.phase.kind !== 'question' || !q.suddenDeathTile) throw new Error('Expected SD question')
      const answer = idx === 0 ? q.suddenDeathTile.question.answer : (q.suddenDeathTile.question.answer + 1) % 4
      match = finishChecking(submitAnswer(q, answer, q.phase.until - 100))
      if (match.phase.kind !== 'result') throw new Error('Expected SD result')
      match = advanceMatch(match, match.phase.until)
    }

    expect(match.phase.kind).toBe('finished')
    expect(match.tieResolution).toBe('sudden-death-score')
    const standings = getStandings(match)
    expect(standings.map(entry => [entry.team.name, entry.rank, entry.score])).toEqual([
      ['Aurora', 1, 500],
      ['Nova', 2, 400],
      ['Orbit', 3, 300],
    ])
  })

  it('mengutamakan soal Sulit untuk petak bom meski Babak 1 melakukan swap adil', () => {
    const customQuestions: DemoQuestion[] = [
      ...Array.from({ length: 10 }, (_, idx) => ({
        prompt: `Hard ${idx + 1}`,
        choices: ['A', 'B', 'C', 'D'],
        answer: 0,
        difficulty: 'hard' as const,
        seconds: 35,
      })),
      ...Array.from({ length: 18 }, (_, idx) => ({
        prompt: `Easy ${idx + 1}`,
        choices: ['A', 'B', 'C', 'D'],
        answer: 1,
        difficulty: 'easy' as const,
      })),
    ]
    let match = createMatch({ ...fourTeamConfig, preferHardBombs: true, questions: customQuestions }, keepOrder)
    expect(match.bombDifficulty).toMatchObject({ bombsNeeded: 10, hardAvailable: 10, hardUsed: 10, fallbackUsed: 0 })

    // Force a Babak 1 draw that picks a normal tile when team 0 wants bomb (or vice versa)
    const reversePick = () => 0
    for (let turn = 0; turn < 12; turn += 1) {
      const drawn = drawTile(match, turn * 40_000, false, reversePick)
      if (drawn.phase.kind !== 'draw') throw new Error('Expected draw')
      const reveal = advanceMatch(drawn, drawn.phase.until)
      const qPhase = advanceMatch(reveal, 'until' in reveal.phase ? reveal.phase.until : 0)
      if (qPhase.phase.kind !== 'question') throw new Error('Expected question')
      const activeTile = qPhase.tiles[qPhase.phase.tile]
      if (activeTile.kind === 'bomb') {
        expect(activeTile.question.difficulty).toBe('hard')
        expect(qPhase.phase.until - qPhase.phase.startedAt).toBe(35_000)
      } else {
        expect(activeTile.question.difficulty).toBe('easy')
        expect(qPhase.phase.until - qPhase.phase.startedAt).toBe(20_000)
      }
      const checked = submitAnswer(qPhase, activeTile.question.answer, qPhase.phase.until - 100)
      match = advanceMatch(finishChecking(checked), 'until' in checked.phase ? checked.phase.until + 3000 : 0)
    }
    expect(match.phase.kind).toBe('round-break')
    const r2 = startRoundTwo(match, keepOrder)
    expect(r2.tiles.filter(t => t.kind === 'bomb').every(t => t.question.difficulty === 'hard')).toBe(true)
  })

  it('menghitung sisa waktu hanya pada jawaban benar dan memecah seri di Sudden Death lewat waktu tercepat', () => {
    const customQuestions: DemoQuestion[] = Array.from({ length: 10 }, (_, idx) => ({
      prompt: `Q${idx + 1}`,
      choices: ['A', 'B', 'C', 'D'],
      answer: 0,
      difficulty: 'medium' as const,
    }))
    let match = createMatch({
      size: 6,
      risk: 'easy',
      turns: 3,
      rounds: 1,
      teams: [
        { name: 'Tim A', players: ['Ali'] },
        { name: 'Tim B', players: ['Budi'] },
      ],
      questions: customQuestions,
    }, keepOrder)
    expect(getReserveRemaining(match)).toBe(4)

    for (let turn = 0; turn < 6; turn += 1) {
      const opened = openNextQuestion(match, turn * 30_000)
      const remaining = turn % 2 === 0 ? 2_000 : 8_000
      match = finishChecking(submitAnswer(opened.match, opened.tile.question.answer, opened.until - remaining))
      if (match.phase.kind !== 'result') throw new Error('Expected result')
      match = advanceMatch(match, match.phase.until)
    }

    expect(match.phase).toEqual({ kind: 'sudden-death-intro', tiedTeams: [0, 1] })
    match = startSuddenDeath(match)

    // Cycle 1: both answer right, Tim A slower (3s left) vs Tim B faster (15s left) -> Tim B wins immediately!
    const qA = openSuddenDeathQuestion(match, 300_000)
    if (qA.phase.kind !== 'question') throw new Error('Expected SD Q1')
    match = finishChecking(submitAnswer(qA, 0, qA.phase.until - 3_000))
    if (match.phase.kind !== 'result') throw new Error('Expected result A')
    match = advanceMatch(match, match.phase.until)

    const qB = openSuddenDeathQuestion(match, 340_000)
    if (qB.phase.kind !== 'question') throw new Error('Expected SD Q2')
    match = finishChecking(submitAnswer(qB, 0, qB.phase.until - 15_000))
    if (match.phase.kind !== 'result') throw new Error('Expected result B')
    match = advanceMatch(match, match.phase.until)

    expect(match.phase.kind).toBe('finished')
    expect(match.tieResolution).toBe('sudden-death-time')
    const standings = getStandings(match)
    expect(standings.map(s => [s.team.name, s.rank, s.score, s.sdTimeMs])).toEqual([
      ['Tim B', 1, 400, 15_000],
      ['Tim A', 2, 400, 3_000],
    ])
  })

  it('tidak memulai Sudden Death bila cadangan kurang dari jumlah tim seri dan tidak memberi bonus waktu pada jawaban salah', () => {
    const sevenQuestions: DemoQuestion[] = Array.from({ length: 7 }, (_, idx) => ({
      prompt: `Q${idx + 1}`,
      choices: ['A', 'B', 'C', 'D'],
      answer: 0,
      difficulty: 'easy' as const,
    }))
    let match = createMatch({
      size: 6,
      risk: 'easy',
      turns: 3,
      rounds: 1,
      teams: [
        { name: 'Tim A', players: ['Ali'] },
        { name: 'Tim B', players: ['Budi'] },
      ],
      questions: sevenQuestions,
    }, keepOrder)
    expect(getReserveRemaining(match)).toBe(1) // < 2 tied teams!

    for (let turn = 0; turn < 6; turn += 1) {
      const opened = openNextQuestion(match, turn * 30_000)
      // Turn 0 & 1: both wrong even though Tim A answered instantly (19s left -> MUST earn 0 ms!)
      // Turn 2 & 3: both right, Tim B faster (12s left vs 5s left)
      // Turn 4 & 5: both right, equal (5s left each)
      const isWrong = turn < 2
      const choice = isWrong ? 1 : 0
      const remaining = turn === 0 ? 19_000 : turn === 3 ? 12_000 : 5_000
      match = finishChecking(submitAnswer(opened.match, choice, opened.until - remaining))
      if (match.phase.kind !== 'result') throw new Error('Expected result')
      match = advanceMatch(match, match.phase.until)
    }

    expect(match.phase.kind).toBe('finished')
    expect(match.tieResolution).toBe('total-time')
    expect(match.correctTimeMs).toEqual([10_000, 17_000])
    const standings = getStandings(match)
    expect(standings.map(s => [s.team.name, s.rank, s.score, s.correctTimeMs])).toEqual([
      ['Tim B', 1, 200, 17_000],
      ['Tim A', 2, 200, 10_000],
    ])
  })

  it('mengurai daftar siswa kelas dari teks tempel dan membagi rata ke tim', () => {
    const parsed = parseStudentRosterText('1. Alya\n2) Bima, alya; - Citra\n\n• Damar\n3: Eka')
    expect(parsed).toEqual(['Alya', 'Bima', 'Citra', 'Damar', 'Eka'])
    const teams = distributeStudentsToTeams(parsed, 3, false)
    expect(teams).toEqual([
      ['Alya', 'Damar'],
      ['Bima', 'Eka'],
      ['Citra'],
    ])
  })
})

describe('Papan Kuis Kejutan audio synth & musik bom', () => {
  const engines: QuizBoardAudio[] = []
  const setup = (muted = false) => {
    const context = new FakeAudioContext()
    const factory = vi.fn(() => context as unknown as AudioContext)
    const engine = new QuizBoardAudio(muted, factory)
    engines.push(engine)
    return { engine, context, factory }
  }

  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    engines.forEach(engine => engine.dispose())
    engines.length = 0
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  it('menunda pembuatan AudioContext, mendukung musik tegang question-bomb, dan efek noise bom', async () => {
    const { engine, context, factory } = setup()
    expect(factory).not.toHaveBeenCalled()

    engine.startMusic('intro')
    await settle()
    const timerCount = vi.getTimerCount()
    expect(factory).toHaveBeenCalledOnce()
    expect(context.oscillators.length).toBeGreaterThan(0)

    engine.startMusic('intro')
    await settle()
    expect(factory).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(timerCount)

    engine.startMusic('question-bomb')
    await settle()
    expect(engine.getActiveTrack()).toBe('question-bomb')
    const beforeThrow = context.oscillators.length
    const beforeNoise = context.noiseSources.length
    engine.playCue('bomb-throw')
    await settle()
    expect(context.oscillators.length).toBeGreaterThan(beforeThrow)
    engine.playCue('bomb-blast')
    await settle()
    expect(context.noiseSources.length).toBeGreaterThan(beforeNoise)

    const beforePodium = context.oscillators.length
    const beforePodiumNoise = context.noiseSources.length
    engine.playCue('podium-drumroll')
    engine.playCue('podium-step', 2)
    engine.playCue('podium-champion')
    await settle()
    expect(context.oscillators.length).toBeGreaterThan(beforePodium)
    expect(context.noiseSources.length).toBeGreaterThan(beforePodiumNoise)
  })

  it('menghentikan musik dan efek saat dibisukan serta memulihkannya ketika dibuka kembali', async () => {
    const { engine, context } = setup()
    engine.startMusic('board')
    await settle()
    const initialCount = context.oscillators.length
    expect(initialCount).toBeGreaterThan(0)

    engine.setMuted(true)
    engine.playCue('bomb-blast')
    await settle()
    expect(context.oscillators).toHaveLength(initialCount)

    engine.setMuted(false)
    await settle()
    vi.advanceTimersByTime(400)
    expect(context.oscillators.length).toBeGreaterThan(initialCount)
    engine.dispose()
    expect(context.close).toHaveBeenCalledOnce()
  })
})
