import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { canAccessStudio } from '../../auth/studio-access'
import { playApi, playLoginUrl, type PlaySession } from '../../services/play-api'
import type { MysteryBoardSnapshot } from '../../services/mystery-board-api'
import { Icon } from '../../ui/Icon'
import { useUi } from '../../ui/UiContext'
import { fireArcadeConfetti } from '../arcade/arcade-fx'
import { useGameFullscreen } from '../shared/use-game-fullscreen'
import { useReducedMotion } from '../shared/use-reduced-motion'
import { MysteryBoardCover } from './MysteryBoardCover'
import { MysteryBoardHub } from './MysteryBoardHub'
import { MysteryBoardServerStage } from './MysteryBoardServerStage'
import { QuizBoard, TEAM_THEMES } from './QuizBoard'
import {
  AnswerCheck, BoardCountdown, BombChoiceCard, FinishPanel, QuestionPanel, RoundBreakPanel, ScorePanel,
  SuddenDeathIntroPanel, TileReveal, TurnCallout, TurnControls, TurnResult, VictoryCeremony,
} from './TurnPresentation'
import {
  advanceMatch, computeBombCount, createMatch, drawTile, getTeamPlayer, isInteractiveKeyboardTarget,
  openSuddenDeathQuestion, QUESTION_SECONDS, resolveBombChoice, RISK_LABEL, ROUND_OPTIONS,
  startRoundTwo, startSuddenDeath, submitAnswer, summarizeQuestionPool, TURN_OPTIONS, type Match,
  type MatchConfig, type Risk, type RoundCount, type Tile,
} from './engine'
import { demoQuestions } from './demo-questions'
import {
  DEFAULT_CLASS_PRESETS, deleteSavedClass, distributeStudentsToTeams,
  loadSavedClasses, parseStudentRosterText, saveClassRoster, type SavedClassRoster,
} from './roster'
import { useQuizBoardAudio } from './use-quiz-board-audio'
import './quiz-board.css'

const STORAGE_KEY = 'utiplay.mystery-board.demo.v3'

const DEFAULT_TEAMS = [
  { name: 'Aurora', players: 'Alya, Faris, Hafiz' },
  { name: 'Nova', players: 'Bima, Nisa, Kevin' },
  { name: 'Orbit', players: 'Citra, Damar, Intan' },
  { name: 'Meteor', players: 'Eka, Gita, Laila' },
] as const

type DraftConfig = {
  risk: Risk
  teamCount: number
  turns: number
  rounds: RoundCount
  preferHardBombs: boolean
  teams: Array<{ name: string; players: string }>
}

function initialDraft(saved: MatchConfig | null): DraftConfig {
  return {
    risk: saved?.risk ?? 'medium',
    teamCount: saved?.teams.length ?? 4,
    turns: saved?.turns ?? 5,
    rounds: saved?.rounds ?? 2,
    preferHardBombs: saved?.preferHardBombs ?? true,
    teams: DEFAULT_TEAMS.map((team, index) => {
      const fromSaved = saved?.teams[index]
      return fromSaved ? { name: fromSaved.name, players: fromSaved.players.join(', ') } : { ...team }
    }),
  }
}

function buildMatchConfig(draft: DraftConfig): MatchConfig {
  const size = draft.teamCount * draft.turns
  return {
    size,
    risk: draft.risk,
    turns: draft.turns,
    rounds: draft.rounds,
    preferHardBombs: draft.preferHardBombs,
    teams: draft.teams.slice(0, draft.teamCount).map((team, index) => {
      const name = team.name.trim() || DEFAULT_TEAMS[index].name
      const players = team.players.split(',').map(player => player.trim()).filter(Boolean)
      return { name, players: players.length ? players : [name] }
    }),
  }
}

function restoreMatch(): Match | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const match = JSON.parse(raw) as Match
    if (
      Array.isArray(match.tiles)
      && match.tiles.length === match.config.size
      && match.config.teams.length >= 2
      && match.config.teams.length === match.scores.length
      && Array.isArray(match.correctTimeMs)
      && Array.isArray(match.sdCorrectTimeMs)
      && Array.isArray(match.history)
      && Array.isArray(match.questionPool)
      && Array.isArray(match.playerCursors)
      && Array.isArray(match.throwsLeft)
      && ['waiting', 'draw', 'reveal', 'bomb-choice', 'question', 'checking', 'result', 'round-break', 'sudden-death-intro', 'finished'].includes(match.phase.kind)
    ) {
      return match
    }
  } catch {
    // Fresh demo starts when storage is blocked or unreadable.
  }
  return null
}

function SetupDialog({
  draft,
  onSave,
  onSaveAndStart,
  onClose,
}: {
  draft: DraftConfig
  onSave: (next: DraftConfig) => void
  onSaveAndStart: (next: DraftConfig) => void
  onClose: () => void
}) {
  const [risk, setRisk] = useState<Risk>(draft.risk)
  const [teamCount, setTeamCount] = useState<number>(draft.teamCount)
  const [turns, setTurns] = useState<number>(draft.turns)
  const [rounds, setRounds] = useState<RoundCount>(draft.rounds)
  const [preferHardBombs, setPreferHardBombs] = useState<boolean>(draft.preferHardBombs)
  const [teams, setTeams] = useState(() => draft.teams.map(team => ({ ...team })))

  const [savedClasses, setSavedClasses] = useState<SavedClassRoster[]>(loadSavedClasses)
  const [selectedClassId, setSelectedClassId] = useState<string>('')
  const [className, setClassName] = useState<string>('')
  const [rosterText, setRosterText] = useState<string>('')
  const [rosterNotice, setRosterNotice] = useState<string>('')

  const allClasses = useMemo(() => [...savedClasses, ...DEFAULT_CLASS_PRESETS], [savedClasses])
  const parsedStudents = useMemo(() => parseStudentRosterText(rosterText), [rosterText])
  const isCustomClassSelected = savedClasses.some(item => item.id === selectedClassId)

  const boardSize = teamCount * turns
  const totalMatchQuestions = boardSize * rounds
  const bomb1 = computeBombCount(boardSize, teamCount, risk, 1)
  const bomb2 = computeBombCount(boardSize, teamCount, risk, 2)
  const poolSummary = useMemo(
    () => summarizeQuestionPool(demoQuestions, boardSize, teamCount, risk, rounds),
    [boardSize, teamCount, risk, rounds],
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  function updateTeam(index: number, field: 'name' | 'players', value: string) {
    setTeams(current => current.map((team, idx) => (idx === index ? { ...team, [field]: value } : team)))
  }

  function handleSelectClass(id: string) {
    setSelectedClassId(id)
    setRosterNotice('')
    const found = allClasses.find(item => item.id === id)
    if (!found) return
    setClassName(found.name.replace(/^Contoh · /, ''))
    setRosterText(found.students.join('\n'))
  }

  function handleSaveClass() {
    const targetName = className.trim() || `Kelas ${savedClasses.length + 1}`
    if (parsedStudents.length === 0) {
      setRosterNotice('Tempel minimal satu nama siswa sebelum menyimpan kelas.')
      return
    }
    const next = saveClassRoster(targetName, parsedStudents)
    setSavedClasses(next)
    const created = next.find(item => item.name.toLocaleLowerCase('id-ID') === targetName.toLocaleLowerCase('id-ID'))
    if (created) setSelectedClassId(created.id)
    setClassName(targetName)
    setRosterNotice(`Kelas "${targetName}" (${parsedStudents.length} siswa) tersimpan di browser.`)
  }

  function handleDeleteClass() {
    if (!isCustomClassSelected) return
    const next = deleteSavedClass(selectedClassId)
    setSavedClasses(next)
    setSelectedClassId('')
    setRosterNotice('Daftar kelas tersimpan dihapus.')
  }

  function applyRosterToTeams(shuffleOrder: boolean) {
    if (parsedStudents.length === 0) {
      setRosterNotice('Pilih kelas atau tempel daftar nama siswa terlebih dahulu.')
      return
    }
    const groups = distributeStudentsToTeams(parsedStudents, teamCount, shuffleOrder)
    setTeams(current => current.map((team, index) => (
      index < teamCount ? { ...team, players: groups[index].join(', ') } : team
    )))
    setRosterNotice(
      `${parsedStudents.length} siswa ${shuffleOrder ? 'diacak' : 'dibagi rata'} ke ${teamCount} tim.`,
    )
  }

  function currentDraft(): DraftConfig {
    return { risk, teamCount, turns, rounds, preferHardBombs, teams }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSaveAndStart(currentDraft())
  }

  return <div className="pk-modal-backdrop" onClick={onClose}>
    <div
      className="pk-panel pk-modal pk-setup-modal arcade-scrollbar"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pk-setup-title"
      onClick={event => event.stopPropagation()}
    >
      <div className="pk-modal-header">
        <div>
          <span className="pk-modal-eyebrow">Persiapan Panggung</span>
          <h2 id="pk-setup-title"><Icon name="settings" /> Atur Tim, Siswa &amp; Petak</h2>
        </div>
        <button type="button" className="pk-icon-btn" aria-label="Tutup pengaturan" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>

      <form className="pk-setup-form" onSubmit={handleSubmit}>
        <div className="pk-setup-grid">
          <section className="pk-setup-section">
            <h3><Icon name="grid" /> Format Babak &amp; Risiko</h3>
            <fieldset className="pk-fieldset">
              <legend>Tingkat risiko</legend>
              <div className="pk-risk-options">
                <label>
                  <input type="radio" name="pk-risk" checked={risk === 'easy'} onChange={() => setRisk('easy')} />
                  <Icon name="shield" /><span>Santai</span>
                </label>
                <label>
                  <input type="radio" name="pk-risk" checked={risk === 'medium'} onChange={() => setRisk('medium')} />
                  <Icon name="bolt" /><span>Waspada</span>
                </label>
              </div>
              <p className="pk-hint">
                {risk === 'easy'
                  ? 'Semua petak berisi soal biasa (+100 benar).'
                  : rounds === 2
                    ? `Babak 1: ${bomb1} bom adil (${bomb1 / teamCount}/tim). Babak 2: ${bomb2} bom acak + kartu Lempar.`
                    : `Babak 1: ${bomb1} bom adil (${bomb1 / teamCount}/tim) pada ${boardSize} petak.`}
              </p>
              {risk === 'medium' && (
                <div className="pk-bomb-difficulty">
                  <label className="pk-check-row">
                    <input
                      type="checkbox"
                      checked={preferHardBombs}
                      onChange={event => setPreferHardBombs(event.target.checked)}
                    />
                    <span>Utamakan soal Sulit untuk petak Bom</span>
                  </label>
                  {preferHardBombs && (
                    <p className="pk-hint">
                      {poolSummary.hard >= poolSummary.bombsNeeded
                        ? `Semua ${poolSummary.bombsNeeded} petak bom memakai soal Sulit (${poolSummary.hard} tersedia).`
                        : `Tersedia ${poolSummary.hard} soal Sulit untuk ${poolSummary.bombsNeeded} petak bom; sisa ${poolSummary.bombsNeeded - poolSummary.hard} petak mengambil soal Sedang.`}
                    </p>
                  )}
                </div>
              )}
            </fieldset>

            <div className="pk-control-row">
              <label htmlFor="pk-rounds">Format babak</label>
              <select id="pk-rounds" value={rounds} onChange={event => setRounds(Number(event.target.value) as RoundCount)}>
                {ROUND_OPTIONS.map(value => (
                  <option key={value} value={value}>
                    {value === 2 ? '2 Babak (Sapu Bersih + Bom Misteri)' : '1 Babak (Sapu Bersih)'}
                  </option>
                ))}
              </select>
            </div>
            <div className="pk-control-row">
              <label htmlFor="pk-team-count">Jumlah tim</label>
              <select id="pk-team-count" value={teamCount} onChange={event => setTeamCount(Number(event.target.value))}>
                {[2, 3, 4].map(value => <option key={value} value={value}>{value} tim</option>)}
              </select>
            </div>
            <div className="pk-control-row">
              <label htmlFor="pk-turns">Soal per tim / babak</label>
              <select id="pk-turns" value={turns} onChange={event => setTurns(Number(event.target.value))}>
                {TURN_OPTIONS.map(value => (
                  <option key={value} value={value}>{value} soal ({value * teamCount} petak/babak)</option>
                ))}
              </select>
            </div>

            <div className="pk-roster-box">
              <div className="pk-roster-box-head">
                <h4><Icon name="users" /> Impor cepat siswa per kelas</h4>
                <span>{parsedStudents.length} siswa</span>
              </div>
              <div className="pk-roster-select-row">
                <select
                  aria-label="Pilih kelas tersimpan"
                  value={selectedClassId}
                  onChange={event => handleSelectClass(event.target.value)}
                >
                  <option value="">Pilih contoh / kelas tersimpan…</option>
                  {savedClasses.length > 0 && (
                    <optgroup label="Kelas tersimpan di browser">
                      {savedClasses.map(item => (
                        <option key={item.id} value={item.id}>{item.name} ({item.students.length} siswa)</option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Contoh siap coba">
                    {DEFAULT_CLASS_PRESETS.map(item => (
                      <option key={item.id} value={item.id}>{item.name} ({item.students.length} siswa)</option>
                    ))}
                  </optgroup>
                </select>
                {isCustomClassSelected && (
                  <button type="button" className="pk-btn pk-btn-soft pk-btn-danger-soft" onClick={handleDeleteClass}>
                    Hapus
                  </button>
                )}
              </div>
              <input
                type="text"
                aria-label="Nama kelas"
                placeholder="Nama kelas (mis. VIII A)"
                value={className}
                maxLength={48}
                onChange={event => setClassName(event.target.value)}
              />
              <textarea
                aria-label="Daftar nama siswa"
                rows={4}
                placeholder={'Tempel daftar nama siswa (1 baris 1 nama, atau pisahkan koma).\nContoh:\n1. Alya\n2. Bima\n3. Citra'}
                value={rosterText}
                onChange={event => setRosterText(event.target.value)}
              />
              <div className="pk-roster-actions">
                <button type="button" className="pk-btn pk-btn-soft" onClick={() => applyRosterToTeams(true)}>
                  <Icon name="spark" /> Acak ke Tim
                </button>
                <button type="button" className="pk-btn pk-btn-soft" onClick={() => applyRosterToTeams(false)}>
                  <Icon name="layers" /> Bagi Rata
                </button>
                <button type="button" className="pk-btn pk-btn-soft" onClick={handleSaveClass}>
                  Simpan Kelas
                </button>
              </div>
              {rosterNotice && <p className="pk-roster-notice" role="status">{rosterNotice}</p>}
            </div>
          </section>

          <section className="pk-setup-section">
            <h3><Icon name="trophy" /> Tim &amp; Perwakilan ({teamCount} tim)</h3>
            <p className="pk-hint">
              Semua <strong>{boardSize} petak</strong> per babak dihabiskan merata. Anggota dipanggil bergilir supaya adil.
            </p>
            <div className="pk-teams-list">
              {teams.slice(0, teamCount).map((team, index) => {
                const theme = TEAM_THEMES[index]
                return <fieldset
                  className="pk-fieldset pk-team-fields"
                  key={index}
                  style={{ '--team-color': theme.hex, '--team-soft': theme.soft } as CSSProperties}
                >
                  <legend>
                    <span className="pk-team-pill-mini" style={{ background: theme.hex, color: theme.ink }}>
                      Tim {index + 1}
                    </span>
                  </legend>
                  <label>
                    Nama tim
                    <input value={team.name} maxLength={30} onChange={event => updateTeam(index, 'name', event.target.value)} />
                  </label>
                  <label>
                    Perwakilan (pisah koma)
                    <input value={team.players} maxLength={600} onChange={event => updateTeam(index, 'players', event.target.value)} />
                  </label>
                </fieldset>
              })}
            </div>
          </section>
        </div>

        <div className="pk-modal-footer">
          <p className="pk-setup-summary">
            {boardSize} petak/babak × {rounds} babak = {totalMatchQuestions} soal (+{poolSummary.reserveAvailable} cadangan Sudden Death) · {QUESTION_SECONDS} detik/soal
          </p>
          <div className="pk-modal-footer-actions">
            <button type="button" className="pk-btn pk-btn-soft" onClick={() => onSave(currentDraft())}>
              Simpan saja
            </button>
            <button type="submit" className="pk-btn pk-btn-3d pk-btn-green">
              <Icon name="play" /> Mulai permainan
            </button>
          </div>
        </div>
      </form>
    </div>
  </div>
}

export function QuizBoardPage() {
  const { confirm } = useUi()
  const queryParams = useMemo(() => new URLSearchParams(window.location.search), [])
  const bankParam = queryParams.get('bank')
  const matchParam = queryParams.get('match')
  const presetParam = queryParams.get('preset')
  const [pendingInitialMatchId, setPendingInitialMatchId] = useState<string | null>(matchParam)

  const [session, setSession] = useState<PlaySession | null>()
  const [activeServerMatch, setActiveServerMatch] = useState<{
    snapshot: MysteryBoardSnapshot
    countdown: boolean
  } | null>(null)
  const stageRef = useRef<'hub' | 'demo' | 'server'>('hub')
  const demoFinishedRef = useRef(false)
  const stageEntryRef = useRef<Record<string, unknown> | null>(null)
  const stageEntryOpenRef = useRef(false)
  const approvedBack = useRef(false)
  const pushStageEntry = useCallback((stage: 'demo' | 'server') => {
    if (stageEntryOpenRef.current) return
    const entry = { ...(window.history.state ?? {}), mbStage: stage }
    window.history.pushState(entry, '', window.location.href)
    stageEntryRef.current = entry
    stageEntryOpenRef.current = true
  }, [])

  const [match, setMatch] = useState(() => presetParam ? null : restoreMatch())
  const keepStoredDemo = useRef(Boolean(presetParam))
  const [draft, setDraft] = useState<DraftConfig>(() => initialDraft(match?.config ?? null))
  const [showSetup, setShowSetup] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [calloutKey, setCalloutKey] = useState<string | null>(null)
  const [audioUnlocked, setAudioUnlocked] = useState(false)
  const [ceremonyDismissedFor, setCeremonyDismissedFor] = useState<Match | null>(() => (
    match?.phase.kind === 'finished' ? match : null
  ))
  const [ceremonyChampionFor, setCeremonyChampionFor] = useState<Match | null>(() => (
    match?.phase.kind === 'finished' ? match : null
  ))

  useEffect(() => {
    let active = true
    playApi
      .session()
      .then((userSession) => {
        if (active) setSession(userSession)
      })
      .catch(() => {
        // Guests and offline browsers continue in instant demo mode.
        if (active) setSession(null)
      })
    return () => {
      active = false
    }
  }, [])

  const fullscreen = useGameFullscreen()
  const reducedMotion = useReducedMotion()
  const audio = useQuizBoardAudio()
  const { controls } = audio
  const phase = match?.phase
  const activeTile: Tile | null = match && phase && 'tile' in phase
    ? (phase.tile === -1 ? match.suddenDeathTile : match.tiles[phase.tile] ?? null)
    : null
  const lastPresentedPhase = useRef(phase)
  const lastCalledKey = useRef<string | null>(match ? `${match.roundStage}-${match.turn}` : null)
  stageRef.current = activeServerMatch ? 'server' : match ? 'demo' : 'hub'
  demoFinishedRef.current = Boolean(match && match.phase.kind === 'finished')

  useEffect(() => {
    const clearDemoState = () => {
      setMatch(null)
      setCountdown(null)
      setCalloutKey(null)
      setConfirmReset(false)
      setCeremonyDismissedFor(null)
      setCeremonyChampionFor(null)
      lastCalledKey.current = null
    }
    const onPopState = () => {
      if (approvedBack.current) {
        approvedBack.current = false
        stageEntryOpenRef.current = false
        if (stageRef.current === 'server') setActiveServerMatch(null)
        else if (stageRef.current === 'demo') clearDemoState()
        return
      }
      const stage = stageRef.current
      if (stage === 'hub') return
      if (stage === 'server') {
        stageEntryOpenRef.current = false
        setActiveServerMatch(null)
        return
      }
      if (demoFinishedRef.current) {
        stageEntryOpenRef.current = false
        clearDemoState()
        return
      }
      // Restore the stage entry before asking so the board stays mounted while deciding.
      if (stageEntryRef.current) window.history.pushState(stageEntryRef.current, '', window.location.href)
      void confirm({
        title: 'Akhiri permainan ini?',
        message: 'Progres permainan ini akan hilang. Kamu bisa memulai sesi baru setelahnya.',
        confirmLabel: 'Akhiri permainan',
        cancelLabel: 'Lanjut bermain',
      }).then(approved => {
        if (!approved) return
        approvedBack.current = true
        window.history.back()
      })
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [confirm])

  const unlockAudio = useCallback(() => {
    setAudioUnlocked(true)
  }, [])

  useEffect(() => {
    if (audioUnlocked) return
    const handleGesture = () => setAudioUnlocked(true)
    window.addEventListener('pointerdown', handleGesture, { once: true })
    window.addEventListener('keydown', handleGesture, { once: true })
    return () => {
      window.removeEventListener('pointerdown', handleGesture)
      window.removeEventListener('keydown', handleGesture)
    }
  }, [audioUnlocked])

  useEffect(() => {
    try {
      if (match) {
        keepStoredDemo.current = false
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(match))
      } else if (!keepStoredDemo.current) sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // Storage may be blocked in sandboxed browsers.
    }
    if (!match || !('until' in match.phase)) return
    const delay = Math.max(0, match.phase.until - Date.now())
    const id = window.setTimeout(() => {
      const now = Date.now()
      setMatch(current => (current === match ? advanceMatch(current, now) : current))
    }, delay + 1)
    return () => window.clearTimeout(id)
  }, [match])

  const showVictoryCeremony = Boolean(match && phase?.kind === 'finished' && ceremonyDismissedFor !== match)

  // Background music per scene — switches immediately to tense 'question-bomb' whenever a Bomb tile is active.
  useEffect(() => {
    if (!audioUnlocked || activeServerMatch) return
    if (!match) {
      controls.music('intro')
      return
    }
    const isBombTense = activeTile?.kind === 'bomb'
      && (match.phase.kind === 'reveal'
        || match.phase.kind === 'bomb-choice'
        || match.phase.kind === 'question'
        || match.phase.kind === 'checking')
    if (isBombTense) {
      controls.music('question-bomb')
      return
    }
    if (match.phase.kind === 'question' || match.phase.kind === 'checking') {
      controls.music('question')
      return
    }
    if (match.phase.kind === 'finished') {
      const championReady = ceremonyDismissedFor === match || ceremonyChampionFor === match
      controls.music(championReady ? 'win' : 'silent')
      return
    }
    controls.music('board')
  }, [audioUnlocked, activeServerMatch, match, activeTile, ceremonyDismissedFor, ceremonyChampionFor, controls])

  // Countdown sequence (3 -> 2 -> 1 -> MULAI!).
  useEffect(() => {
    if (countdown === null) return
    if (countdown > 0) {
      const cue = countdown === 3 ? 'countdown-3' : countdown === 2 ? 'countdown-2' : 'countdown-1'
      controls.cue(cue)
      const id = window.setTimeout(() => setCountdown(v => (v === null ? null : v - 1)), 650)
      return () => window.clearTimeout(id)
    }
    controls.cue('start')
    if (!reducedMotion) fireArcadeConfetti('round')
    const id = window.setTimeout(() => setCountdown(null), 550)
    return () => window.clearTimeout(id)
  }, [countdown, controls, reducedMotion])

  // Callout ceremony on every new waiting turn.
  const currentTurnKey = match ? `${match.roundStage}-${match.turn}` : null
  useEffect(() => {
    if (!match || countdown !== null || match.phase.kind !== 'waiting' || !currentTurnKey) {
      if (match?.phase.kind !== 'waiting') setCalloutKey(null)
      return
    }
    if (lastCalledKey.current === currentTurnKey) return
    lastCalledKey.current = currentTurnKey
    setCalloutKey(currentTurnKey)
    controls.cue('callout')
    const id = window.setTimeout(() => setCalloutKey(null), 3600)
    return () => window.clearTimeout(id)
  }, [match, countdown, currentTurnKey, controls])

  // Sound cues & confetti per phase change.
  useEffect(() => {
    const previous = lastPresentedPhase.current
    lastPresentedPhase.current = phase
    if (!phase || phase === previous) return
    switch (phase.kind) {
      case 'draw': {
        let step = 0
        controls.cue('draw-tick', step)
        const ticks = window.setInterval(() => {
          step += 1
          controls.cue('draw-tick', step)
        }, phase.stepMs)
        return () => window.clearInterval(ticks)
      }
      case 'reveal':
        controls.cue(activeTile?.kind === 'bomb' ? 'reveal-bomb' : 'reveal-normal')
        break
      case 'checking':
        controls.cue('checking')
        break
      case 'result':
        if (activeTile?.outcome?.kind === 'correct') {
          controls.cue(activeTile.kind === 'bomb' ? 'bomb-defused' : 'correct')
          if (!reducedMotion) fireArcadeConfetti(activeTile.kind === 'bomb' ? 'streak' : 'round')
        } else if (activeTile?.kind === 'bomb') {
          controls.cue('bomb-blast')
        } else if (activeTile?.outcome?.kind === 'timeout') {
          controls.cue('timeout')
        } else {
          controls.cue('wrong')
        }
        break
      case 'finished':
        break
    }
  }, [phase, activeTile, controls, reducedMotion])

  const startNewMatch = useCallback((nextDraft: DraftConfig) => {
    unlockAudio()
    if (stageRef.current === 'hub') pushStageEntry('demo')
    setDraft(nextDraft)
    setShowSetup(false)
    setConfirmReset(false)
    lastCalledKey.current = null
    setCalloutKey(null)
    setCeremonyDismissedFor(null)
    setCeremonyChampionFor(null)
    setMatch(createMatch(buildMatchConfig(nextDraft)))
    setCountdown(reducedMotion ? null : 3)
  }, [pushStageEntry, reducedMotion, unlockAudio])

  const handleDraw = useCallback(() => {
    if (!match || match.phase.kind !== 'waiting' || countdown !== null) return
    unlockAudio()
    setCalloutKey(null)
    const next = drawTile(match, Date.now(), reducedMotion)
    setMatch(current => (current === match ? next : current))
  }, [match, countdown, reducedMotion, unlockAudio])

  const handleOpenSuddenDeath = useCallback(() => {
    if (!match || match.roundStage !== 'sudden-death' || match.phase.kind !== 'waiting' || countdown !== null) return
    unlockAudio()
    setCalloutKey(null)
    const next = openSuddenDeathQuestion(match, Date.now())
    setMatch(current => (current === match ? next : current))
  }, [match, countdown, unlockAudio])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!match || showSetup || confirmReset || countdown !== null) return
      if (calloutKey !== null && event.key === 'Escape') {
        setCalloutKey(null)
        return
      }
      if (isInteractiveKeyboardTarget(event) || event.repeat) return
      if (match.phase.kind === 'waiting' && event.key === ' ') {
        event.preventDefault()
        if (match.roundStage === 'sudden-death') handleOpenSuddenDeath()
        else handleDraw()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [match, showSetup, confirmReset, countdown, calloutKey, handleDraw, handleOpenSuddenDeath])

  function resetToIntro() {
    if (match) setDraft(initialDraft(match.config))
    setMatch(null)
    setCountdown(null)
    setCalloutKey(null)
    setConfirmReset(false)
    setCeremonyDismissedFor(null)
    setCeremonyChampionFor(null)
    lastCalledKey.current = null
    const leaveStage = stageEntryOpenRef.current && window.history.state?.mbStage === 'demo'
    stageEntryOpenRef.current = false
    if (leaveStage) {
      approvedBack.current = true
      window.history.back()
    }
  }

  const handleCeremonyChampion = useCallback(() => {
    setCeremonyChampionFor(match)
  }, [match])

  const handleCeremonyReplay = useCallback(() => {
    setCeremonyChampionFor(null)
  }, [])

  const handleCeremonyFinish = useCallback(() => {
    setCeremonyDismissedFor(match)
  }, [match])

  const activeConfig = useMemo(() => buildMatchConfig(draft), [draft])
  const soundLabel = audio.muted ? 'Nyalakan suara' : 'Matikan suara'
  const bomb1Preview = computeBombCount(activeConfig.size, activeConfig.teams.length, draft.risk, 1)
  const bomb2Preview = computeBombCount(activeConfig.size, activeConfig.teams.length, draft.risk, 2)

  const drawBlocked = countdown !== null || confirmReset
  const calloutOpen = Boolean(match && !drawBlocked && calloutKey === currentTurnKey && match.phase.kind === 'waiting')

  if (activeServerMatch) {
    return (
      <MysteryBoardServerStage
        initialSnapshot={activeServerMatch.snapshot}
        startWithCountdown={activeServerMatch.countdown}
        onExitToHub={() => {
          const leaveStage = stageEntryOpenRef.current && window.history.state?.mbStage === 'server'
          stageEntryOpenRef.current = false
          setActiveServerMatch(null)
          if (leaveStage) {
            approvedBack.current = true
            window.history.back()
          }
        }}
      />
    )
  }

  const introTopbar = (
    <>
      <header className="pk-intro-topbar">
        <a className="pk-pill-btn" href="/?game=classroom-action">
          <Icon name="arrowLeft" /> Classroom Action
        </a>
        <div className="pk-tools">
          <button
            type="button"
            className="pk-icon-btn"
            aria-label={soundLabel}
            aria-pressed={!audio.muted}
            title={soundLabel}
            onClick={audio.toggle}
          >
            <Icon name={audio.muted ? 'volumeOff' : 'volume'} />
          </button>
          <button
            type="button"
            className="pk-icon-btn"
            aria-label={fullscreen.active ? 'Keluar dari layar penuh' : 'Layar penuh'}
            title={fullscreen.active ? 'Keluar dari layar penuh' : 'Layar penuh'}
            disabled={fullscreen.pending}
            onClick={() => void fullscreen.toggle()}
          >
            <Icon name={fullscreen.active ? 'minimize' : 'fullscreen'} />
          </button>
        </div>
      </header>
      {fullscreen.error && <p className="pk-stage-alert" role="status">{fullscreen.error}</p>}
    </>
  )

  return <div className="pk-stage arcade-scrollbar" onPointerDown={unlockAudio}>
    {!match && session && (
      <MysteryBoardHub
        isTeacher={canAccessStudio(session)}
        userName={session.name}
        preselectedBankId={bankParam}
        initialPresetId={presetParam}
        initialMatchId={pendingInitialMatchId}
        demoPreview={{
          teams: activeConfig.teams,
          size: activeConfig.size,
          risk: draft.risk,
          rounds: draft.rounds,
          preferHardBombs: draft.preferHardBombs,
          bomb1Count: bomb1Preview,
          bomb2Count: bomb2Preview,
        }}
        onOpenMatch={(snapshot, options) => {
          unlockAudio()
          setPendingInitialMatchId(null)
          if (stageRef.current === 'hub') pushStageEntry('server')
          setActiveServerMatch({ snapshot, countdown: Boolean(options?.countdown) })
        }}
        onStartDemo={() => startNewMatch(draft)}
        onOpenDemoSetup={() => setShowSetup(true)}
        topTools={introTopbar}
      />
    )}

    {!match && !session && presetParam && (
      <div className="pk-intro">
        {introTopbar}
        <main className="pk-intro-content">
          <h1>Preset Mystery Board</h1>
          {session === null ? (
            <a className="pk-btn pk-btn-lime" href={playLoginUrl(`/?game=mystery-board&preset=${encodeURIComponent(presetParam)}`)}>
              Masuk sebagai guru
            </a>
          ) : <p role="status">Memeriksa akun…</p>}
        </main>
      </div>
    )}

    {!match && !session && !presetParam && (
      <div className="pk-intro">
        {introTopbar}

        <main className="pk-intro-content">
          <MysteryBoardCover
            eyebrow="UtiPlay"
            title="Mystery Board"
            description="Undi petak, taklukkan bom, dan kumpulkan poin untuk timmu."
            teams={activeConfig.teams.map(team => ({ name: team.name, memberCount: team.players.length }))}
            rounds={draft.rounds}
            risk={draft.risk}
            tilesPerRound={activeConfig.size}
            normalPoints={100}
            bomb1Count={bomb1Preview}
            bomb2Count={bomb2Preview}
            preferHardBombs={draft.preferHardBombs}
            actions={
              <>
                <button
                  type="button"
                  className="pk-btn pk-btn-lime pk-btn-hero"
                  onClick={() => startNewMatch(draft)}
                >
                  <Icon name="play" /> Mulai permainan
                </button>
                <button
                  type="button"
                  className="pk-btn pk-btn-outline"
                  onClick={() => setShowSetup(true)}
                >
                  <Icon name="settings" /> Atur Tim, Siswa &amp; Petak
                </button>
              </>
            }
          />
        </main>
      </div>
    )}

    {/* ===== Active 1-screen stage ===== */}
    {match && (
      <div className="pk-stage-wrap" inert={showVictoryCeremony}>
        <header className="pk-topbar">
          <a className="pk-pill-btn" href="/?game=classroom-action">
            <Icon name="arrowLeft" /> Classroom Action
          </a>
          <div className="pk-topbar-info">
            <h1>Mystery <span>Board</span></h1>
            <span className="pk-topbar-pill">
              {match.roundStage === 'sudden-death' ? (
                <b>⚡ Sudden Death</b>
              ) : (
                <>
                  <b>Babak {match.roundStage}</b> · {RISK_LABEL[match.config.risk]}
                </>
              )}
            </span>
          </div>
          <div className="pk-tools">
            <button
              type="button"
              className="pk-icon-btn"
              aria-label={soundLabel}
              aria-pressed={!audio.muted}
              title={soundLabel}
              onClick={audio.toggle}
            >
              <Icon name={audio.muted ? 'volumeOff' : 'volume'} />
            </button>
            <button
              type="button"
              className="pk-icon-btn"
              aria-label="Sesi baru"
              title="Sesi baru"
              onClick={() => setConfirmReset(true)}
            >
              <Icon name="refresh" />
            </button>
            <button
              type="button"
              className="pk-icon-btn"
              aria-label={fullscreen.active ? 'Keluar dari layar penuh' : 'Layar penuh'}
              title={fullscreen.active ? 'Keluar dari layar penuh' : 'Layar penuh'}
              disabled={fullscreen.pending}
              onClick={() => void fullscreen.toggle()}
            >
              <Icon name={fullscreen.active ? 'minimize' : 'fullscreen'} />
            </button>
          </div>
        </header>

        {fullscreen.error && <p className="pk-stage-alert" role="status">{fullscreen.error}</p>}

        <main className="pk-layout">
          <TurnControls
            match={match}
            onDraw={handleDraw}
            onOpenSuddenDeath={handleOpenSuddenDeath}
            drawDisabled={drawBlocked}
            calloutOpen={calloutOpen}
          />
          <section className="pk-board-stage" aria-label="Papan permainan">
            <div className="pk-board-frame">
              <div className="pk-board-area">
                <div className="pk-board-art">
                  <QuizBoard match={match} />
                </div>
                {countdown !== null && (
                  <BoardCountdown match={match} remaining={countdown} onSkip={() => setCountdown(null)} />
                )}
                {calloutOpen && (
                  <TurnCallout
                    match={match}
                    onReady={match.roundStage === 'sudden-death' ? handleOpenSuddenDeath : handleDraw}
                    onDismiss={() => setCalloutKey(null)}
                  />
                )}
                {activeTile && phase?.kind === 'reveal' && (
                  <TileReveal tile={activeTile} tileIndex={phase.tile} />
                )}
                {phase?.kind === 'bomb-choice' && (
                  <BombChoiceCard
                    match={match}
                    tileIndex={phase.tile}
                    onChoose={action => {
                      if (action === 'throw') controls.cue('bomb-throw')
                      const now = Date.now()
                      setMatch(current => (current === match ? resolveBombChoice(current, action, now) : current))
                    }}
                  />
                )}
                {phase?.kind === 'question' && activeTile && (() => {
                  const ansTeam = match.config.teams[phase.answeringTeam]
                  const { player } = getTeamPlayer(match, phase.answeringTeam)
                  const thrownFromName = phase.thrownFrom !== null ? match.config.teams[phase.thrownFrom]?.name ?? null : null
                  return <QuestionPanel
                    key={`${match.roundStage}-${phase.tile}-${match.turn}`}
                    tile={activeTile}
                    tileIndex={phase.tile}
                    until={phase.until}
                    teamName={ansTeam.name}
                    teamIndex={phase.answeringTeam}
                    player={player}
                    thrownFromName={thrownFromName}
                    isSuddenDeath={match.roundStage === 'sudden-death'}
                    onSubmit={choice => {
                      const now = Date.now()
                      setMatch(current => (current === match ? submitAnswer(current, choice, now) : current))
                    }}
                  />
                })()}
                {phase?.kind === 'checking' && <AnswerCheck />}
                {phase?.kind === 'result' && activeTile?.outcome && (
                  <TurnResult match={match} tile={activeTile} outcome={activeTile.outcome} />
                )}
                {phase?.kind === 'round-break' && (
                  <RoundBreakPanel
                    match={match}
                    onNextRound={() => {
                      controls.cue('start')
                      setMatch(current => (current === match ? startRoundTwo(current) : current))
                    }}
                  />
                )}
                {phase?.kind === 'sudden-death-intro' && (
                  <SuddenDeathIntroPanel
                    match={match}
                    tiedTeams={phase.tiedTeams}
                    onStart={() => {
                      controls.cue('start')
                      setMatch(current => (current === match ? startSuddenDeath(current) : current))
                    }}
                  />
                )}
                {phase?.kind === 'finished' && !showVictoryCeremony && (
                  <FinishPanel
                    match={match}
                    reset={resetToIntro}
                    onReplayCeremony={() => {
                      setCeremonyChampionFor(null)
                      setCeremonyDismissedFor(null)
                    }}
                  />
                )}
              </div>
            </div>
          </section>

          <ScorePanel match={match} />
        </main>
      </div>
    )}

    {showVictoryCeremony && match && (
      <VictoryCeremony
        match={match}
        reducedMotion={reducedMotion}
        muted={audio.muted}
        onToggleMute={audio.toggle}
        onCue={controls.cue}
        onChampionRevealed={handleCeremonyChampion}
        onReplayStart={handleCeremonyReplay}
        onFinishView={handleCeremonyFinish}
      />
    )}

    {/* ===== Setup modal ===== */}
    {showSetup && (
      <SetupDialog
        draft={draft}
        onSave={next => {
          setDraft(next)
          setShowSetup(false)
        }}
        onSaveAndStart={startNewMatch}
        onClose={() => setShowSetup(false)}
      />
    )}

    {/* ===== Confirm new session ===== */}
    {confirmReset && (
      <div className="pk-modal-backdrop" onClick={() => setConfirmReset(false)}>
        <div
          className="pk-panel pk-modal pk-confirm-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pk-confirm-title"
          onClick={event => event.stopPropagation()}
        >
          <h3 id="pk-confirm-title">Mulai sesi baru?</h3>
          <p>Hasil sesi yang sedang berjalan akan dihapus dan kembali ke layar pembuka.</p>
          <div className="pk-confirm-actions">
            <button type="button" className="pk-btn pk-btn-soft" onClick={() => setConfirmReset(false)}>
              Batal
            </button>
            <button type="button" className="pk-btn pk-btn-3d pk-btn-rose" onClick={resetToIntro}>
              Mulai sesi baru
            </button>
          </div>
        </div>
      </div>
    )}
  </div>
}
