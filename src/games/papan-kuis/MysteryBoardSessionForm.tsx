import { useEffect, useMemo, useRef, useState } from 'react'
import {
  mysteryBoardApi,
  mysteryBoardError,
  type DirectoryClass,
  type DirectoryStudent,
  type MysteryBoardBank,
  type MysteryBoardMatchPayload,
  type MysteryBoardPreset,
  type MysteryBoardSnapshot,
  type MysteryBoardTeamInput,
} from '../../services/mystery-board-api'
import { useUi } from '../../ui/UiContext'
import { TEAM_THEMES } from './QuizBoard'
import { MysteryPrizeFields } from './MysteryPrizeFields'
import { MYSTERY_BOARD_DEFAULT_CONFIG, mysteryBoardQuestionNeeds, mysteryBoardTopic } from './mystery-board-setup'

const DEFAULT_TEAM_NAMES = ['Tim Merah', 'Tim Biru', 'Tim Hijau', 'Tim Ungu', 'Tim Oranye', 'Tim Teal']
const SETUP_STEPS = [
  { id: 'source', label: 'Materi' },
  { id: 'board', label: 'Papan' },
  { id: 'teams', label: 'Tim' },
] as const

type SetupStep = (typeof SETUP_STEPS)[number]['id']

function emptyTeams(count: number): MysteryBoardTeamInput[] {
  return Array.from({ length: count }, (_, idx) => ({
    name: DEFAULT_TEAM_NAMES[idx] ?? `Tim ${idx + 1}`,
    color_key: TEAM_THEMES[idx]?.text ?? null,
    members: [],
  }))
}

type Props = {
  isTeacher: boolean
  banks: MysteryBoardBank[]
  loadingBanks?: boolean
  initialMatch?: MysteryBoardSnapshot | null
  initialPreset?: MysteryBoardPreset | null
  preselectedBankId?: string | null
  onSaved: (match: MysteryBoardSnapshot) => void
  onCancel: () => void
}

export function MysteryBoardSessionForm({
  isTeacher,
  banks,
  loadingBanks = false,
  initialMatch,
  initialPreset,
  preselectedBankId,
  onSaved,
  onCancel,
}: Props) {
  const editingId = initialMatch?.id ?? null
  const config = { ...MYSTERY_BOARD_DEFAULT_CONFIG, ...(initialMatch?.config ?? initialPreset?.config) }
  const suggestedTitle = useRef(initialMatch?.title ?? initialPreset?.title ?? 'Latihan Mystery Board')
  const [title, setTitle] = useState(suggestedTitle.current)
  const [className, setClassName] = useState(initialMatch?.class_name ?? '')
  const { confirm } = useUi()
  const [savedPresets, setSavedPresets] = useState<MysteryBoardPreset[]>([])
  const [chosenPresetId, setChosenPresetId] = useState(initialPreset?.id ?? '')
  const chosenPreset = savedPresets.find((item) => item.id === chosenPresetId)
  const [presetsFailed, setPresetsFailed] = useState(false)
  const [presetListAttempt, setPresetListAttempt] = useState(0)

  useEffect(() => {
    if (!isTeacher || editingId) return
    let active = true
    void mysteryBoardApi.presets().then((presets) => {
      if (active) setSavedPresets(presets)
    }).catch(() => {
      if (active) setPresetsFailed(true)
    })
    return () => { active = false }
  }, [editingId, isTeacher, presetListAttempt])

  // Track explicit user overrides so async bank loading from Studio shortcuts auto-selects cleanly.
  const userTouchedSourceRef = useRef(Boolean(initialPreset))
  const [sourceType, setSourceType] = useState<'bank' | 'demo'>(() => {
    if (initialMatch) return initialMatch.source_type
    if (initialPreset?.bank_id) return 'bank'
    if (preselectedBankId && banks.some((b) => b.id === preselectedBankId)) return 'bank'
    return banks.length > 0 ? 'bank' : 'demo'
  })
  const [bankId, setBankId] = useState<string>(() => {
    if (initialMatch?.bank?.id) return initialMatch.bank.id
    if (initialPreset) return initialPreset.bank_id ?? ''
    if (preselectedBankId && banks.some((b) => b.id === preselectedBankId)) return preselectedBankId
    return banks[0]?.id ?? ''
  })

  useEffect(() => {
    if (editingId || userTouchedSourceRef.current || banks.length === 0) return
    if (preselectedBankId) {
      const targetBank = banks.find((b) => b.id === preselectedBankId)
      if (targetBank) {
        setSourceType('bank')
        setBankId(targetBank.id)
        return
      }
    }
    if (!bankId && sourceType === 'demo') {
      setSourceType('bank')
      setBankId(banks[0].id)
    }
  }, [banks, editingId, preselectedBankId, bankId, sourceType])

  const [teamCount, setTeamCount] = useState(config.team_count)
  const [tilesPerTeam, setTilesPerTeam] = useState(config.tiles_per_team)
  const [rounds, setRounds] = useState(config.rounds)
  const [risk, setRisk] = useState(config.risk)
  const [bombsPerTeam, setBombsPerTeam] = useState(config.bombs_per_team)
  const [pointsPerQuestion, setPointsPerQuestion] = useState(config.points_per_question)
  const [wrongPenalty, setWrongPenalty] = useState(config.wrong_penalty)
  const [secondsPerQuestion, setSecondsPerQuestion] = useState(config.seconds_per_question)
  const [timingMode, setTimingMode] = useState(config.timing_mode)
  const [preferHardBombs, setPreferHardBombs] = useState(config.prefer_hard_bombs)
  const [prizeName, setPrizeName] = useState(config.prize_name ?? null)
  const [topicFilter, setTopicFilter] = useState(config.topic_filter ?? '')

  const [teams, setTeams] = useState<MysteryBoardTeamInput[]>(() => {
    if (initialMatch?.teams?.length) {
      return initialMatch.teams.map((t, idx) => ({
        name: t.name,
        color_key: t.color_key ?? TEAM_THEMES[idx]?.text ?? null,
        members: [...(t.members ?? [])],
      }))
    }
    return emptyTeams(config.team_count)
  })
  const [manualMemberInputs, setManualMemberInputs] = useState<Record<number, string>>({})

  // Directory classroom & student state (Teachers only)
  const [directoryConfigured, setDirectoryConfigured] = useState(false)
  const [directoryClasses, setDirectoryClasses] = useState<DirectoryClass[]>([])
  const [directorySyncedAt, setDirectorySyncedAt] = useState<string | null>(null)
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>(initialMatch?.classroom_id ?? '')
  const [classStudents, setClassStudents] = useState<DirectoryStudent[]>([])
  const [loadingDirectory, setLoadingDirectory] = useState(false)
  const [syncingDirectory, setSyncingDirectory] = useState(false)
  const [directoryMessage, setDirectoryMessage] = useState('')
  const lastDirClassNameRef = useRef<string>(initialMatch?.classroom_id ? (initialMatch.class_name ?? '') : '')

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [activeStep, setActiveStep] = useState<SetupStep>('source')
  const requestIdRef = useRef(crypto.randomUUID())

  useEffect(() => {
    if (!isTeacher) return
    let active = true
    setLoadingDirectory(true)
    mysteryBoardApi
      .directoryClasses()
      .then((payload) => {
        if (!active) return
        setDirectoryConfigured(payload.configured)
        setDirectorySyncedAt(payload.synced_at)
        setDirectoryClasses(payload.classes)
      })
      .catch(() => {
        // Silent fallback to manual entry when directory endpoint unavailable
      })
      .finally(() => {
        if (active) setLoadingDirectory(false)
      })
    return () => {
      active = false
    }
  }, [isTeacher])

  useEffect(() => {
    if (!isTeacher || !selectedClassroomId) {
      setClassStudents([])
      return
    }
    let active = true
    mysteryBoardApi
      .directoryStudents(selectedClassroomId)
      .then((data) => {
        if (!active) return
        setClassStudents(data.students)
        lastDirClassNameRef.current = data.classroom.name
        setClassName((prev) => (prev.trim() ? prev : data.classroom.name))
      })
      .catch((err) => {
        if (active) setDirectoryMessage(mysteryBoardError(err))
      })
    return () => {
      active = false
    }
  }, [isTeacher, selectedClassroomId])

  const selectedBank = useMemo(() => banks.find((b) => b.id === bankId) ?? null, [banks, bankId])

  useEffect(() => {
    setTeams((current) => {
      if (current.length === teamCount) return current
      if (current.length < teamCount) {
        const extra = Array.from({ length: teamCount - current.length }, (_, offset) => {
          const idx = current.length + offset
          return {
            name: DEFAULT_TEAM_NAMES[idx] ?? `Tim ${idx + 1}`,
            color_key: TEAM_THEMES[idx]?.text ?? null,
            members: [],
          }
        })
        return [...current, ...extra]
      }
      return current.slice(0, teamCount)
    })
  }, [teamCount])

  useEffect(() => {
    if (risk === 'easy') {
      if (bombsPerTeam !== 0) setBombsPerTeam(0)
      return
    }
    if (bombsPerTeam < 1) {
      setBombsPerTeam(1)
    } else if (bombsPerTeam >= tilesPerTeam) {
      setBombsPerTeam(Math.max(1, tilesPerTeam - 1))
    }
  }, [risk, tilesPerTeam, bombsPerTeam])

  const { total: mainNeeded, bombs: bombsNeeded } = mysteryBoardQuestionNeeds({
    team_count: teamCount, tiles_per_team: tilesPerTeam, rounds, risk, bombs_per_team: bombsPerTeam,
  })
  const selectedTopic = mysteryBoardTopic(selectedBank, topicFilter)
  const difficultyCounts = selectedTopic?.difficulty_counts ?? selectedBank?.difficulty_counts

  const halfBase = Math.round(pointsPerQuestion * 0.5)
  const bombKeepPoints = pointsPerQuestion + halfBase
  const bombMissPoints = -halfBase

  const poolStats = useMemo(() => {
    if (sourceType === 'demo') {
      return {
        availablePg: 50,
        hardCount: 16,
        reserveCount: Math.max(0, 50 - mainNeeded),
      }
    }
    if (!selectedBank) {
      return { availablePg: 0, hardCount: 0, reserveCount: 0 }
    }
    const topicCount = topicFilter ? (selectedTopic?.count ?? 0) : selectedBank.pg_count
    return {
      availablePg: topicCount,
      hardCount: selectedTopic?.difficulty_counts?.hard
        ?? (topicCount === 0 ? 0 : topicCount < selectedBank.pg_count && selectedBank.difficulty_counts.hard > 0
          ? null
          : selectedBank.difficulty_counts.hard),
      reserveCount: Math.max(0, topicCount - mainNeeded),
    }
  }, [sourceType, selectedBank, selectedTopic, topicFilter, mainNeeded])

  const enoughQuestions = poolStats.availablePg >= mainNeeded
  const possibleBombFallback = preferHardBombs && bombsNeeded > 0
    && (poolStats.hardCount === null || poolStats.hardCount < bombsNeeded)
  const availabilityStyle = enoughQuestions
    ? (poolStats.reserveCount >= teamCount && !possibleBombFallback ? 'is-ok' : 'is-warn')
    : 'is-bad'

  const assignedStudentIds = useMemo(() => {
    const ids = new Set<string>()
    for (const team of teams) {
      for (const m of team.members) {
        if (m.id) ids.add(m.id)
      }
    }
    return ids
  }, [teams])

  const unassignedStudents = useMemo(
    () => classStudents.filter((s) => !assignedStudentIds.has(s.id)),
    [classStudents, assignedStudentIds],
  )

  const handleClassroomChange = (nextClassId: string) => {
    if (nextClassId !== selectedClassroomId) {
      // Drop all directory-linked students from the old class so rosters never mix across classes.
      setTeams((prev) =>
        prev.map((t) => ({
          ...t,
          members: t.members.filter((m) => !m.id),
        })),
      )
      setClassStudents([])
    }
    setSelectedClassroomId(nextClassId)
    const picked = directoryClasses.find((c) => c.id === nextClassId)
    if (picked) {
      const prevAutoName = lastDirClassNameRef.current
      setClassName((prev) => (!prev.trim() || prev === prevAutoName ? picked.name : prev))
      lastDirClassNameRef.current = picked.name
    } else if (!nextClassId) {
      const prevAutoName = lastDirClassNameRef.current
      setClassName((prev) => (prev === prevAutoName ? '' : prev))
      lastDirClassNameRef.current = ''
    }
  }

  const handleSyncDirectory = async () => {
    setSyncingDirectory(true)
    setDirectoryMessage('')
    try {
      const res = await mysteryBoardApi.directorySync()
      const fresh = await mysteryBoardApi.directoryClasses()
      setDirectoryConfigured(fresh.configured)
      setDirectorySyncedAt(fresh.synced_at)
      setDirectoryClasses(fresh.classes)
      setDirectoryMessage(`Sinkronisasi selesai: ${res.classes_count} kelas, ${res.students_count} siswa aktif.`)
      if (selectedClassroomId) {
        const stuData = await mysteryBoardApi.directoryStudents(selectedClassroomId)
        setClassStudents(stuData.students)
      }
    } catch (err) {
      setDirectoryMessage(mysteryBoardError(err))
    } finally {
      setSyncingDirectory(false)
    }
  }

  const applyPreset = (preset: 'quick' | 'standard' | 'easy-1round') => {
    if (preset === 'quick') {
      setRounds(2)
      setRisk('medium')
      setTeamCount(3)
      setTilesPerTeam(3)
      setBombsPerTeam(1)
    } else if (preset === 'standard') {
      setRounds(2)
      setRisk('medium')
      setTeamCount(4)
      setTilesPerTeam(5)
      setBombsPerTeam(1)
    } else {
      setRounds(1)
      setRisk('easy')
      setTeamCount(3)
      setTilesPerTeam(3)
      setBombsPerTeam(0)
    }
  }

  const applySavedPreset = async () => {
    const preset = chosenPreset
    if (!preset) return

    const next = preset.config
    const removesEditedTeams = teams.slice(next.team_count).some((team, index) => (
      team.members.length > 0 || team.name !== DEFAULT_TEAM_NAMES[next.team_count + index]
    ))
    if (removesEditedTeams && !await confirm({
      title: 'Pakai preset dengan tim lebih sedikit?',
      message: `Pengaturan ini menyisakan ${next.team_count} tim. Nama dan anggota pada tim selebihnya akan dikeluarkan dari sesi ini.`,
      confirmLabel: 'Pakai preset',
    })) return

    if (!title.trim() || title === suggestedTitle.current) setTitle(preset.title)
    suggestedTitle.current = preset.title
    userTouchedSourceRef.current = true
    setSourceType(preset.bank_id || banks.length > 0 ? 'bank' : 'demo')
    setBankId(preset.bank_id ?? '')
    setTopicFilter(next.topic_filter ?? '')
    setTeamCount(next.team_count)
    setTilesPerTeam(next.tiles_per_team)
    setRounds(next.rounds)
    setRisk(next.risk)
    setBombsPerTeam(next.bombs_per_team)
    setPointsPerQuestion(next.points_per_question)
    setWrongPenalty(next.wrong_penalty)
    setSecondsPerQuestion(next.seconds_per_question)
    setTimingMode(next.timing_mode)
    setPreferHardBombs(next.prefer_hard_bombs)
    setPrizeName(next.prize_name ?? null)
    setError('')
  }

  const updateTeamName = (index: number, value: string) => {
    setTeams((prev) => prev.map((t, i) => (i === index ? { ...t, name: value } : t)))
  }

  const addDirectoryStudentToTeam = (teamIdx: number, studentId: string) => {
    if (!studentId) return
    const student = classStudents.find((s) => s.id === studentId)
    if (!student) return
    setTeams((prev) =>
      prev.map((team, idx) => {
        const withoutStudent = team.members.filter((m) => m.id !== student.id)
        if (idx === teamIdx) {
          return { ...team, members: [...withoutStudent, { id: student.id, name: student.name }] }
        }
        return { ...team, members: withoutStudent }
      }),
    )
  }

  const addManualMemberToTeam = (teamIdx: number) => {
    const raw = (manualMemberInputs[teamIdx] ?? '').trim()
    if (!raw) return
    setTeams((prev) =>
      prev.map((t, idx) =>
        idx === teamIdx ? { ...t, members: [...t.members, { id: null, name: raw.slice(0, 80) }] } : t,
      ),
    )
    setManualMemberInputs((prev) => ({ ...prev, [teamIdx]: '' }))
  }

  const removeMemberFromTeam = (teamIdx: number, memberIdx: number) => {
    setTeams((prev) =>
      prev.map((t, idx) =>
        idx === teamIdx ? { ...t, members: t.members.filter((_, mIdx) => mIdx !== memberIdx) } : t,
      ),
    )
  }

  const distributeRemainingRandomly = () => {
    if (unassignedStudents.length === 0) return
    const shuffled = [...unassignedStudents]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    setTeams((prev) => {
      const next = prev.map((t) => ({ ...t, members: [...t.members] }))
      shuffled.forEach((student, i) => {
        let targetIdx = i % next.length
        let minLen = next[targetIdx].members.length
        for (let t = 0; t < next.length; t++) {
          if (next[t].members.length < minLen) {
            minLen = next[t].members.length
            targetIdx = t
          }
        }
        next[targetIdx].members.push({ id: student.id, name: student.name })
      })
      return next
    })
  }

  const clearAllMembers = () => {
    setTeams((prev) => prev.map((t) => ({ ...t, members: [] })))
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving || loadingBanks) return
    setError('')
    if (title.trim().length < 3) {
      setActiveStep('source')
      setError('Judul permainan minimal 3 karakter.')
      return
    }
    if (sourceType === 'bank' && !bankId) {
      setActiveStep('source')
      setError('Pilih Bank Soal yang sudah diterbitkan terlebih dahulu.')
      return
    }
    if (!enoughQuestions) {
      setError(`Soal PG tidak mencukupi (${poolStats.availablePg} tersedia, butuh ${mainNeeded}).`)
      return
    }
    const invalidRule = event.currentTarget.querySelector<HTMLInputElement>('#mb-panel-board input:invalid')
    if (invalidRule) {
      setActiveStep('board')
      setError(`${invalidRule.labels?.[0]?.textContent ?? 'Aturan papan'}: ${invalidRule.validationMessage}`)
      requestAnimationFrame(() => invalidRule.focus())
      return
    }
    if (teams.some((t) => t.name.trim().length === 0)) {
      setActiveStep('teams')
      setError('Semua nama kelompok wajib diisi.')
      return
    }

    const payload: MysteryBoardMatchPayload = {
      ...(editingId ? {} : { request_id: requestIdRef.current }),
      title: title.trim(),
      class_name: className.trim() || null,
      classroom_id: isTeacher && selectedClassroomId ? selectedClassroomId : null,
      source_type: sourceType,
      bank_id: sourceType === 'bank' ? bankId : null,
      config: {
        team_count: teamCount,
        tiles_per_team: tilesPerTeam,
        rounds,
        risk,
        bombs_per_team: risk === 'easy' ? 0 : Math.max(1, Math.min(tilesPerTeam - 1, bombsPerTeam)),
        points_per_question: pointsPerQuestion,
        wrong_penalty: wrongPenalty,
        seconds_per_question: secondsPerQuestion,
        timing_mode: timingMode,
        prefer_hard_bombs: preferHardBombs,
        prize_name: prizeName?.trim() ?? null,
        topic_filter: sourceType === 'bank' && topicFilter ? topicFilter : null,
      },
      teams: teams.map((t) => ({
        name: t.name.trim(),
        color_key: t.color_key ?? null,
        members: t.members.map((m) => ({
          id: isTeacher && selectedClassroomId ? (m.id ?? null) : null,
          name: m.name.trim(),
        })),
      })),
    }

    setSaving(true)
    try {
      const saved = editingId
        ? await mysteryBoardApi.update(editingId, payload)
        : await mysteryBoardApi.create(payload)
      onSaved(saved)
    } catch (err) {
      setError(mysteryBoardError(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="pk-form-shell" noValidate onChange={() => setError('')} onSubmit={handleSubmit}>
      <header className="pk-form-header">
        {editingId && <p className="pk-form-eyebrow">Edit Sesi Mystery Board</p>}
        <h2>{editingId ? initialMatch?.title : 'Siapkan Mystery Board'}</h2>
      </header>

      <nav className="pk-form-steps" aria-label="Langkah pengaturan sesi">
        {SETUP_STEPS.map(({ id, label }) => (
          <button
            key={id}
            id={`mb-step-${id}`}
            type="button"
            className="pk-btn"
            aria-current={activeStep === id ? 'step' : undefined}
            aria-controls={`mb-panel-${id}`}
            onClick={() => setActiveStep(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      <section className="pk-form-card arcade-scrollbar" id="mb-panel-source" aria-labelledby="mb-step-source" hidden={activeStep !== 'source'}>
        <div className="pk-field-row">
          {isTeacher && !editingId && savedPresets.length > 0 && (
            <div className="pk-field">
              <label htmlFor="mb-saved-preset">Preset dari Studio</label>
              <div className="pk-saved-preset">
                <select id="mb-saved-preset" value={chosenPreset?.id ?? ''} onChange={(event) => setChosenPresetId(event.target.value)}>
                  <option value="">Pilih preset tersimpan</option>
                  {savedPresets.map((preset) => <option key={preset.id} value={preset.id}>{preset.title}</option>)}
                </select>
                <button type="button" className="pk-btn pk-btn-outline" onClick={() => void applySavedPreset()} disabled={!chosenPreset || saving || loadingBanks}>
                  Pakai preset
                </button>
              </div>
            </div>
          )}
          <div className="pk-field">
            <label htmlFor="mb-title">Nama sesi permainan</label>
            <input
              id="mb-title"
              type="text"
              maxLength={120}
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mis. VIII A · Latihan Soal Bab 3"
            />
          </div>
        </div>

        <div className="pk-field-row">
          <div className="pk-field">
            <label htmlFor="mb-class-label">Keterangan kelas / acara (opsional)</label>
            <input
              id="mb-class-label"
              type="text"
              maxLength={80}
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="Mis. VIII A / Umum"
            />
          </div>

          <div className="pk-field">
            <label htmlFor="mb-source-type">Sumber soal</label>
            <select
              id="mb-source-type"
              disabled={loadingBanks}
              value={sourceType}
              onChange={(e) => {
                userTouchedSourceRef.current = true
                const next = e.target.value === 'bank' ? 'bank' : 'demo'
                setSourceType(next)
                setTopicFilter('')
                if (next === 'bank' && !bankId && banks[0]) setBankId(banks[0].id)
              }}
            >
              <option value="bank" disabled={banks.length === 0}>
                {loadingBanks ? 'Memuat daftar Bank Soal...' : `Bank Soal Terbit (${banks.length} tersedia)`}
              </option>
              <option value="demo">Paket Bawaan Mystery Board (50 PG)</option>
            </select>
          </div>
        </div>

        {sourceType === 'bank' && (
          <div className="pk-field-row">
            <div className="pk-field">
              <label htmlFor="mb-bank-select">Pilih Bank Soal (khusus Pilihan Ganda)</label>
              <select
                id="mb-bank-select"
                value={bankId}
                onChange={(e) => {
                  userTouchedSourceRef.current = true
                  setBankId(e.target.value)
                  setTopicFilter('')
                }}
              >
                {!selectedBank && <option value={bankId} disabled>{bankId ? 'Bank Soal belum tersedia' : 'Pilih Bank Soal'}</option>}
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} · {b.subject} ({b.pg_count} PG · Sulit {b.difficulty_counts.hard}) [{b.is_owner ? (b.visibility === 'public' ? 'Milik Anda · Publik' : 'Milik Anda') : 'Publik'}]
                  </option>
                ))}
              </select>
              {!isTeacher && (
                <small className="pk-field-hint">
                  Anda masuk sebagai Member Publik. Hanya Bank Soal berstatus Publik dan Paket Bawaan yang dapat dimainkan.
                </small>
              )}
            </div>

            {selectedBank && (selectedBank.topics.length > 0 || topicFilter) && (
              <div className="pk-field">
                <label htmlFor="mb-topic-filter">Filter topik (opsional)</label>
                <select id="mb-topic-filter" value={selectedTopic?.name ?? topicFilter} onChange={(e) => setTopicFilter(e.target.value)}>
                  <option value="">Semua topik ({selectedBank.pg_count} soal)</option>
                  {topicFilter && !selectedTopic && <option value={topicFilter} disabled>{topicFilter} (tidak tersedia)</option>}
                  {selectedBank.topics.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name} ({t.count} soal)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {sourceType === 'bank' && difficultyCounts && (
          <p className="pk-field-hint">
            {selectedTopic?.difficulty_counts ? selectedTopic.name : 'Seluruh bank'} · {difficultyCounts.easy} Mudah · {difficultyCounts.medium} Sedang · {difficultyCounts.hard} Sulit
          </p>
        )}
        {isTeacher && (
          <p className="pk-field-hint">
            <a href="/?view=studio&game=question-bank">Kelola Bank Soal di Studio</a>
          </p>
        )}
        {presetsFailed && (
          <div className="pk-field-hint pk-saved-preset-retry">
            <span role="status">Daftar preset gagal dimuat.</span>
            <button type="button" className="pk-chip-btn" onClick={() => {
              setPresetsFailed(false)
              setPresetListAttempt((current) => current + 1)
            }}>Muat ulang preset</button>
          </div>
        )}
      </section>

      <section className="pk-form-card arcade-scrollbar" id="mb-panel-board" aria-labelledby="mb-step-board" hidden={activeStep !== 'board'}>
        <div className="pk-form-card-head">
          <h3>Format cepat</h3>
          <div className="pk-preset-pills">
            <button type="button" className="pk-chip-btn" onClick={() => applyPreset('quick')}>
              Uji Cepat (3×3×2)
            </button>
            <button type="button" className="pk-chip-btn" onClick={() => applyPreset('standard')}>
              Standar (4×5×2)
            </button>
            <button type="button" className="pk-chip-btn" onClick={() => applyPreset('easy-1round')}>
              Santai 1 Babak
            </button>
          </div>
        </div>

        <div className="pk-field-grid-4">
          <div className="pk-field">
            <label htmlFor="mb-rounds">Format babak</label>
            <select id="mb-rounds" value={rounds} onChange={(e) => setRounds(Number(e.target.value) === 1 ? 1 : 2)}>
              <option value={2}>2 Babak (Bawaan)</option>
              <option value={1}>1 Babak (Singkat)</option>
            </select>
          </div>
          <div className="pk-field">
            <label htmlFor="mb-risk">Mode risiko</label>
            <select
              id="mb-risk"
              value={risk}
              onChange={(e) => {
                const next = e.target.value === 'easy' ? 'easy' : 'medium'
                setRisk(next)
                setBombsPerTeam(next === 'easy' ? 0 : 1)
              }}
            >
              <option value="medium">Waspada (Ada Bom)</option>
              <option value="easy">Santai (Tanpa Bom)</option>
            </select>
          </div>
          <div className="pk-field">
            <label htmlFor="mb-teams">Jumlah tim</label>
            <select id="mb-teams" value={teamCount} onChange={(e) => setTeamCount(Number(e.target.value))}>
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>{n} tim</option>
              ))}
            </select>
          </div>
          <div className="pk-field">
            <label htmlFor="mb-tiles">Petak/tim/babak</label>
            <select id="mb-tiles" value={tilesPerTeam} onChange={(e) => setTilesPerTeam(Number(e.target.value))}>
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>{n} petak</option>
              ))}
            </select>
          </div>
        </div>

        <div className="pk-field-grid-4">
          <div className="pk-field">
            <label htmlFor="mb-bombs">Bom/tim (Babak 1)</label>
            <select
              id="mb-bombs"
              disabled={risk === 'easy'}
              value={risk === 'easy' ? 0 : bombsPerTeam}
              onChange={(e) => setBombsPerTeam(Number(e.target.value))}
            >
              {risk === 'easy' ? (
                <option value={0}>0 bom (Santai)</option>
              ) : (
                Array.from({ length: Math.max(1, tilesPerTeam - 1) }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>{n} bom</option>
                ))
              )}
            </select>
          </div>
          <div className="pk-field">
            <label htmlFor="mb-points">Poin dasar benar</label>
            <input
              id="mb-points"
              type="number"
              min={10}
              max={500}
              step={10}
              value={pointsPerQuestion}
              onChange={(e) => setPointsPerQuestion(Number(e.target.value) || 100)}
            />
          </div>
          <div className="pk-field">
            <label htmlFor="mb-penalty">Penalti salah biasa</label>
            <input
              id="mb-penalty"
              type="number"
              min={0}
              max={500}
              step={10}
              value={wrongPenalty}
              onChange={(e) => setWrongPenalty(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
          <div className="pk-field">
            <label htmlFor="mb-seconds">Waktu default (dtk)</label>
            <input
              id="mb-seconds"
              type="number"
              min={10}
              max={300}
              value={secondsPerQuestion}
              onChange={(e) => setSecondsPerQuestion(Math.max(10, Math.min(300, Number(e.target.value) || 20)))}
            />
          </div>
        </div>

        <div className="pk-field-row">
          <div className="pk-field">
            <label htmlFor="mb-timing-mode">Pengaturan durasi soal</label>
            <select
              id="mb-timing-mode"
              value={timingMode}
              onChange={(e) => setTimingMode(e.target.value === 'fixed' ? 'fixed' : 'question')}
            >
              <option value="question">Ikuti durasi tiap soal di Bank Soal</option>
              <option value="fixed">Seragam semua soal ({secondsPerQuestion} detik)</option>
            </select>
          </div>

          {risk === 'medium' && (
            <label className="pk-check-inline">
              <input
                type="checkbox"
                checked={preferHardBombs}
                onChange={(e) => setPreferHardBombs(e.target.checked)}
              />
              <span>Utamakan soal Sulit untuk Petak Bom</span>
            </label>
          )}
        </div>

        <MysteryPrizeFields name={prizeName} onChange={setPrizeName} />
        {risk === 'medium' && (
          <p className="pk-field-hint">
            Bom babak 1 dijawab sendiri (+{bombKeepPoints} / −{Math.abs(bombMissPoints)}).
            {rounds === 2 && ` Bom babak 2 boleh dilempar sekali (+${pointsPerQuestion} / −${Math.abs(bombMissPoints)}).`}
          </p>
        )}
      </section>

      <section className="pk-form-card pk-teams-card arcade-scrollbar" id="mb-panel-teams" aria-labelledby="mb-step-teams" hidden={activeStep !== 'teams'}>
        <div className="pk-teams-head">
          <div>
            <h3>{teamCount} kelompok pemain</h3>
            <p className="pk-field-hint">
              Tiap kelompok punya satu urutan giliran. Jika daftar anggota diisi, perwakilan dipanggil bergantian otomatis dan nilainya terekap di laporan.
            </p>
          </div>
        </div>

        {isTeacher && (
          <div className="pk-directory-bar">
            <div className="pk-directory-select">
              <label htmlFor="mb-directory-class">Anggota dari Direktori Sekolah (Utiverse)</label>
              <select
                id="mb-directory-class"
                disabled={loadingDirectory}
                value={selectedClassroomId}
                onChange={(e) => handleClassroomChange(e.target.value)}
              >
                <option value="">
                  {loadingDirectory
                    ? 'Memuat kelas...'
                    : directoryClasses.length > 0
                      ? '— Pilih kelas tersimpan atau isi manual —'
                      : 'Belum ada roster kelas tersinkron (pakai input manual)'}
                </option>
                {directoryClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} ({cls.students_count} siswa{cls.year_name ? ` · ${cls.year_name}` : ''})
                  </option>
                ))}
              </select>
            </div>

            {selectedClassroomId && classStudents.length > 0 && (
              <div className="pk-directory-actions">
                <span className="pk-dir-count">
                  {classStudents.length} siswa · {unassignedStudents.length} belum berkelompok
                </span>
                <button
                  type="button"
                  className="pk-btn pk-btn-soft"
                  disabled={unassignedStudents.length === 0}
                  onClick={distributeRemainingRandomly}
                >
                  Bagi acak sisa siswa
                </button>
                <button type="button" className="pk-btn pk-btn-outline" onClick={clearAllMembers}>
                  Kosongkan anggota
                </button>
              </div>
            )}

            {directoryConfigured && (
              <button
                type="button"
                className="pk-btn pk-btn-outline"
                disabled={syncingDirectory}
                onClick={handleSyncDirectory}
              >
                {syncingDirectory ? 'Menyinkronkan...' : 'Sinkronkan Roster'}
              </button>
            )}

            {(directoryMessage || directorySyncedAt) && (
              <p className="pk-dir-meta">
                {directoryMessage || `Sinkron terakhir: ${new Date(directorySyncedAt!).toLocaleString('id-ID')}`}
              </p>
            )}
          </div>
        )}

        <div className="pk-team-cards-grid">
          {teams.map((team, teamIdx) => {
            const theme = TEAM_THEMES[teamIdx % TEAM_THEMES.length]
            return (
              <article key={teamIdx} className="pk-team-edit-card">
                <header className="pk-team-edit-head">
                  <span className="pk-team-dot" style={{ background: theme.text }} />
                  <input
                    type="text"
                    maxLength={40}
                    aria-label={`Nama kelompok ${teamIdx + 1}`}
                    value={team.name}
                    onChange={(e) => updateTeamName(teamIdx, e.target.value)}
                  />
                  <span className="pk-team-member-count">{team.members.length} anggota</span>
                </header>

                {team.members.length > 0 && (
                  <ul className="pk-member-chips">
                    {team.members.map((member, mIdx) => (
                      <li key={`${member.id ?? 'm'}-${member.name}-${mIdx}`}>
                        <span>{member.name}</span>
                        <button
                          type="button"
                          aria-label={`Keluarkan ${member.name}`}
                          onClick={() => removeMemberFromTeam(teamIdx, mIdx)}
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {isTeacher && selectedClassroomId && unassignedStudents.length > 0 && (
                  <select
                    className="pk-member-picker"
                    aria-label={`Tambah siswa ke ${team.name}`}
                    value=""
                    onChange={(e) => addDirectoryStudentToTeam(teamIdx, e.target.value)}
                  >
                    <option value="">+ Tambah siswa kelas...</option>
                    {unassignedStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.nis ? ` (${s.nis})` : ''}
                      </option>
                    ))}
                  </select>
                )}

                <div className="pk-manual-member-add">
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="+ Ketik nama manual..."
                    aria-label={`Tambah anggota manual ke ${team.name}`}
                    value={manualMemberInputs[teamIdx] ?? ''}
                    onChange={(e) => setManualMemberInputs((prev) => ({ ...prev, [teamIdx]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addManualMemberToTeam(teamIdx)
                      }
                    }}
                  />
                  <button type="button" className="pk-btn pk-btn-soft" onClick={() => addManualMemberToTeam(teamIdx)}>
                    Tambah
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <footer className="pk-form-footer">
        <div className={`pk-stock-banner ${availabilityStyle}`} aria-live="polite">
          <p>
            <strong>{poolStats.availablePg} PG tersedia</strong> · {mainNeeded} dibutuhkan · {poolStats.reserveCount} cadangan
            {enoughQuestions && poolStats.reserveCount < teamCount && ` (Sudden Death perlu ${teamCount})`}
          </p>
          {preferHardBombs && bombsNeeded > 0 && (
            <p>
              {bombsNeeded} petak bom · {poolStats.hardCount === null ? 'Stok Sulit per topik belum diketahui' : `${poolStats.hardCount} soal Sulit tersedia`}
              {possibleBombFallback && '. Jika kurang, bom memakai soal Sedang, lalu Mudah.'}
            </p>
          )}
        </div>
        <div className="pk-form-footer-actions">
          <button type="button" className="pk-btn pk-btn-outline" disabled={saving} onClick={onCancel}>Batal</button>
          <button type="submit" className="pk-btn pk-btn-lime" disabled={saving || loadingBanks || !enoughQuestions}>
            {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Sesi'}
          </button>
        </div>
        {error && <p className="pk-form-alert" role="alert">{error}</p>}
      </footer>
    </form>
  )
}
