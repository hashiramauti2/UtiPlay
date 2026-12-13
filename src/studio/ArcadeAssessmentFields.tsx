import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ASSESSMENT_REVIEW_LABELS,
  ASSESSMENT_REVIEW_OPTIONS,
  normalizeAssessmentReview,
  type ArcadeAssessmentClassroom,
  type ArcadeAssessmentConfig,
  type ArcadeAssessmentStudent,
} from '../games/arcade/content'
import {
  mysteryBoardApi,
  type DirectoryClass,
  type DirectoryStudent,
} from '../services/mystery-board-api'
import { createTelegramLink, fetchTelegramStatus, type TelegramConnectionStatus } from '../services/presence-api'
import { Icon } from '../ui/Icon'

type Props = {
  assessment: ArcadeAssessmentConfig
  onChange: (assessment: ArcadeAssessmentConfig) => void
  disabled?: boolean
  published?: boolean
}

function studentRow(student: DirectoryStudent, classroom: ArcadeAssessmentClassroom): ArcadeAssessmentStudent {
  return {
    id: student.id,
    name: student.name,
    class_external_id: classroom.id,
    class_name: classroom.name,
  }
}

const MAPPING_LABELS: Record<string, string> = {
  verified: 'Terpetakan',
  unmapped: 'Belum terpetakan',
  ambiguous: 'Ambigu',
  not_seen: 'Belum pernah masuk',
}

function mappingStatus(student: DirectoryStudent): string {
  return student.identity_mapping?.status ?? 'not_seen'
}

export function ArcadeAssessmentFields({ assessment, onChange, disabled = false, published = false }: Props) {
  const [classes, setClasses] = useState<DirectoryClass[]>([])
  const [studentsByClass, setStudentsByClass] = useState<Record<string, DirectoryStudent[]>>({})
  const [loadingClasses, setLoadingClasses] = useState(true)
  const [loadingStudents, setLoadingStudents] = useState<Record<string, boolean>>({})
  const [error, setError] = useState('')
  const [telegramBusy, setTelegramBusy] = useState(false)
  const [telegramLink, setTelegramLink] = useState<string | null>(null)
  const [telegramError, setTelegramError] = useState('')
  const [telegramStatus, setTelegramStatus] = useState<TelegramConnectionStatus | null>(null)
  const [telegramChecking, setTelegramChecking] = useState(false)
  const autoFilled = useRef(new Set<string>())
  const inFlightStudents = useRef(new Set<string>())
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  const refreshTelegramStatus = useCallback(() => {
    setTelegramChecking(true)
    void fetchTelegramStatus()
      .then((status) => { if (mounted.current) setTelegramStatus(status) })
      .catch(() => { if (mounted.current) setTelegramStatus(null) })
      .finally(() => { if (mounted.current) setTelegramChecking(false) })
  }, [])

  useEffect(() => {
    refreshTelegramStatus()
    // Linking happens inside Telegram; re-check when the teacher returns to the tab.
    const onFocus = () => refreshTelegramStatus()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refreshTelegramStatus])

  const selectedClasses = assessment.classrooms
  const standalone = assessment.standalone_remedial === true
  const selectedIds = new Set(selectedClasses.map((classroom) => classroom.id))
  const selectedStudentIds = new Set((assessment.students ?? []).map((student) => student.id))
  const selectedNeedsAttention = selectedClasses.flatMap((classroom) =>
    (studentsByClass[classroom.id] ?? []).filter(
      (student) => selectedStudentIds.has(student.id) && mappingStatus(student) !== 'verified',
    ),
  )

  const update = (values: Partial<ArcadeAssessmentConfig>) => onChange({ ...assessment, ...values })

  useEffect(() => {
    let active = true
    setLoadingClasses(true)
    void mysteryBoardApi
      .directoryClasses()
      .then((payload) => {
        if (!active) return
        setClasses(payload.classes)
        setError(payload.classes.length ? '' : 'Roster sekolah belum tersinkron. Sinkronkan Direktori Utiverse sebelum menerbitkan Asesmen.')
      })
      .catch((problem) => {
        if (active) setError(problem instanceof Error ? problem.message : 'Roster kelas belum dapat dimuat.')
      })
      .finally(() => {
        if (active) setLoadingClasses(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const missing = selectedClasses
      .map((classroom) => classroom.id)
      .filter((id) => !studentsByClass[id] && !inFlightStudents.current.has(id))
    if (!missing.length) return
    for (const id of missing) {
      inFlightStudents.current.add(id)
      setLoadingStudents((current) => ({ ...current, [id]: true }))
      void mysteryBoardApi
        .directoryStudents(id)
        .then((payload) => {
          if (mounted.current) setStudentsByClass((current) => ({ ...current, [id]: payload.students }))
        })
        .catch((problem) => {
          if (mounted.current) setError(problem instanceof Error ? problem.message : 'Daftar siswa kelas belum dapat dimuat.')
        })
        .finally(() => {
          inFlightStudents.current.delete(id)
          if (mounted.current) setLoadingStudents((current) => ({ ...current, [id]: false }))
        })
    }
    // Only reload when the selected class list changes; in-flight requests are tracked separately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClasses])

  // Selecting a class includes all of its active students once. Teachers can then uncheck individuals.
  useEffect(() => {
    if (standalone) return
    const additions: ArcadeAssessmentStudent[] = []
    for (const classroom of selectedClasses) {
      const students = studentsByClass[classroom.id]
      if (!students || autoFilled.current.has(classroom.id)) continue
      autoFilled.current.add(classroom.id)
      for (const student of students) {
        if (!selectedStudentIds.has(student.id)) additions.push(studentRow(student, classroom))
      }
    }
    if (additions.length) update({ students: [...(assessment.students ?? []), ...additions] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentsByClass, selectedClasses, standalone])

  const toggleClass = (classroom: DirectoryClass, checked: boolean) => {
    if (checked) {
      if (selectedIds.has(classroom.id)) return
      autoFilled.current.delete(classroom.id)
      update({
        classrooms: [
          ...selectedClasses,
          { id: classroom.id, name: classroom.name, year_name: classroom.year_name },
        ],
      })
    } else {
      autoFilled.current.delete(classroom.id)
      update({
        classrooms: selectedClasses.filter((item) => item.id !== classroom.id),
        students: (assessment.students ?? []).filter((student) => student.class_external_id !== classroom.id),
      })
    }
  }

  const toggleStudent = (student: ArcadeAssessmentStudent, checked: boolean) => {
    const current = assessment.students ?? []
    update({
      students: checked ? [...current, student] : current.filter((item) => item.id !== student.id),
    })
  }

  const selectAll = (classroom: ArcadeAssessmentClassroom) => {
    const students = studentsByClass[classroom.id] ?? []
    const current = assessment.students ?? []
    const known = new Set(current.map((student) => student.id))
    update({ students: [...current, ...students.filter((student) => !known.has(student.id)).map((student) => studentRow(student, classroom))] })
  }

  const clearClass = (classroom: ArcadeAssessmentClassroom) => {
    update({ students: (assessment.students ?? []).filter((student) => student.class_external_id !== classroom.id) })
  }

  return (
    <div className="arcade-assessment-fields">
      <div className="studio-field">
        <label htmlFor="arcade-assessment-kind">Jenis paket</label>
        <select id="arcade-assessment-kind" disabled={disabled || published} value={standalone ? 'remedial' : 'assessment'} onChange={event => {
          if (event.target.value === 'remedial') update({ standalone_remedial: true, students: [] })
          else { autoFilled.current.clear(); update({ standalone_remedial: false, students: [] }) }
        }}>
          <option value="assessment">Asesmen kelas</option>
          <option value="remedial">Remedial mandiri</option>
        </select>
      </div>
      <div className="studio-field-row">
        <div className="studio-field">
          <label htmlFor="arcade-assessment-passing">Nilai ketuntasan</label>
          <input
            id="arcade-assessment-passing"
            type="number"
            min={0}
            max={100}
            required
            disabled={disabled}
            value={Number.isNaN(assessment.passing_score) ? '' : assessment.passing_score}
            onChange={(event) => update({ passing_score: event.target.valueAsNumber })}
          />
          <p className="studio-help">{standalone ? 'Maksimal 3 kesempatan. Nilai remedial diambil dari percobaan sah terakhir.' : 'Nilai akhir 0–100 adalah rata-rata semua percobaan sah.'}</p>
        </div>
        <div className="studio-field">
          <label htmlFor="arcade-assessment-review">Pembahasan</label>
          <select
            id="arcade-assessment-review"
            disabled={disabled}
            value={normalizeAssessmentReview(assessment.review)}
            onChange={(event) => update({ review: event.target.value as ArcadeAssessmentConfig['review'] })}
          >
            {ASSESSMENT_REVIEW_OPTIONS.map((value) => (
              <option key={value} value={value}>{ASSESSMENT_REVIEW_LABELS[value]}</option>
            ))}
          </select>
          <p className="studio-help">
            {normalizeAssessmentReview(assessment.review) === 'after_attempts_exhausted'
              ? 'Tiap siswa melihat pembahasan begitu jatah percobaannya habis. Siswa yang belum habis tetap terkunci.'
              : normalizeAssessmentReview(assessment.review) === 'after_all_participants_exhausted'
                ? 'Pembahasan terbuka setelah semua peserta menghabiskan jatahnya, atau saat jadwal tutup—mana yang lebih dulu.'
                : 'Pembahasan dibuka setelah jadwal utama dan seluruh susulan ditutup.'}
          </p>
        </div>
      </div>

      <div className="studio-field arcade-telegram-monitor-field">
        <label>
          <input
            type="checkbox"
            disabled={disabled}
            checked={assessment.telegram_monitor === true}
            onChange={(event) => update({ telegram_monitor: event.target.checked })}
          />
          Aktifkan notifikasi Telegram saat siswa mulai
        </label>
        <p className="studio-help">Telegram mengirim satu notifikasi per hari untuk paket ini, lengkap dengan tautan monitor yang sudah difokuskan.</p>
        {telegramStatus?.connected ? (
          <p className="arcade-telegram-status is-connected" role="status">
            <Icon name="check" />
            Telegram terhubung. Notifikasi monitor akan dikirim ke chat Telegrammu.
          </p>
        ) : (
          <>
            <button type="button" className="studio-button" disabled={telegramBusy} onClick={() => {
              setTelegramBusy(true)
              setTelegramError('')
              void createTelegramLink().then(({ url }) => setTelegramLink(url)).catch(() => setTelegramError('Tautan Telegram belum dapat dibuat. Periksa sesi guru dan konfigurasi bot.')).finally(() => setTelegramBusy(false))
            }}>{telegramBusy ? 'Menyiapkan tautan…' : 'Hubungkan Telegram'}</button>
            {telegramLink && <a className="studio-help" href={telegramLink} target="_blank" rel="noreferrer">Buka bot Telegram, lalu tekan Start untuk menyelesaikan penghubungan</a>}
            {telegramLink && <button type="button" className="studio-button" disabled={telegramChecking} onClick={refreshTelegramStatus}>{telegramChecking ? 'Memeriksa status…' : 'Sudah terhubung? Periksa status'}</button>}
            {telegramStatus?.configured === false && <p className="studio-help">Bot Telegram belum dikonfigurasi oleh admin sekolah.</p>}
            {telegramError && <p className="studio-error" role="alert">{telegramError}</p>}
          </>
        )}
      </div>

      <div className="arcade-assessment-roster">
        <div className="arcade-assessment-roster-head">
          <div>
            <h4>Kelas peserta</h4>
            <p className="studio-help">{standalone ? 'Centang siswa yang belum tuntas dan isi nilai ujian asalnya.' : 'Diambil dari roster resmi Direktori Utiverse yang sama dengan Mystery Board.'}</p>
          </div>
          <span className="tr-badge">{selectedClasses.length} kelas · {(assessment.students ?? []).length} siswa</span>
        </div>
        {error && <p className="studio-error" role="alert">{error}</p>}
        {loadingClasses ? (
          <p role="status">Memuat roster kelas…</p>
        ) : classes.length === 0 ? (
          <p className="studio-help">Belum ada kelas aktif. Sinkronkan roster di menu Mystery Board atau hubungi admin sekolah.</p>
        ) : (
          <ul className="arcade-assessment-class-list">
            {classes.map((classroom) => {
              const checked = selectedIds.has(classroom.id)
              const students = studentsByClass[classroom.id] ?? []
              const selected = students.filter((student) => selectedStudentIds.has(student.id))
              return (
                <li key={classroom.id} className={checked ? 'is-selected' : ''}>
                  <label className="arcade-assessment-class-toggle">
                    <input
                      type="checkbox"
                      disabled={disabled || (standalone && published)}
                      checked={checked}
                      onChange={(event) => toggleClass(classroom, event.target.checked)}
                    />
                    <span>
                      <strong>{classroom.name}</strong>
                      <small>
                        {classroom.students_count} siswa aktif
                        {classroom.year_name ? ` · ${classroom.year_name}` : ''}
                      </small>
                    </span>
                  </label>
                  {checked && (
                    <div className="arcade-assessment-students">
                      <div className="arcade-assessment-students-head">
                        <span>{loadingStudents[classroom.id] ? 'Memuat siswa…' : `${selected.length}/${students.length} dipilih${selected.some((student) => mappingStatus(student) !== 'verified') ? ` · ${selected.filter((student) => mappingStatus(student) !== 'verified').length} perlu diperiksa` : ''}`}</span>
                        {!standalone && <div>
                          <button type="button" className="studio-button" disabled={disabled || loadingStudents[classroom.id]} onClick={() => selectAll({ id: classroom.id, name: classroom.name, year_name: classroom.year_name })}>Pilih semua</button>
                          <button type="button" className="studio-button" disabled={disabled || !selected.length} onClick={() => clearClass({ id: classroom.id, name: classroom.name, year_name: classroom.year_name })}>Kosongkan</button>
                        </div>}
                      </div>
                      {!loadingStudents[classroom.id] && students.length === 0 && <p className="studio-help">Tidak ada siswa aktif di kelas ini.</p>}
                      <ul className="arcade-assessment-student-list">
                        {students.map((student) => {
                          const row = studentRow(student, { id: classroom.id, name: classroom.name, year_name: classroom.year_name })
                          const status = mappingStatus(student)
                          const selectedRow = assessment.students?.find(item => item.id === row.id)
                          return (
                            <li key={student.id}>
                              <label>
                                <input
                                  type="checkbox"
                                  disabled={disabled || (standalone && published)}
                                  checked={selectedStudentIds.has(student.id)}
                                  onChange={(event) => toggleStudent(row, event.target.checked)}
                                />
                                <span>{student.name}</span>
                                <small className={`arcade-assessment-mapping is-${status}`}>{MAPPING_LABELS[status] ?? status}</small>
                              </label>
                              {standalone && selectedRow && <label className="studio-field arcade-external-exam-score">
                                <span>Nilai ujian asal {student.name}</span>
                                <input type="number" min={0} max={100} step="any" required disabled={disabled} value={selectedRow.external_exam_score ?? ''} onChange={event => {
                                  const score = event.target.valueAsNumber
                                  update({ students: (assessment.students ?? []).map(item => item.id === row.id ? { ...item, external_exam_score: Number.isFinite(score) ? score : undefined } : item) })
                                }} />
                              </label>}
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {selectedNeedsAttention.length > 0 && (
          <p className="studio-error arcade-assessment-mapping-warning" role="alert">
            <Icon name="alert" />
            {selectedNeedsAttention.length} siswa terpilih belum terverifikasi pemetaan UtiClass → Direktori Utiverse. Minta mereka masuk sekali lewat UtiClass sebelum asesmen dimulai, atau periksa di halaman ini setelah login.
          </p>
        )}
        <p className="studio-help arcade-assessment-mapping-note">
          <Icon name="help" />
          Status pemetaan di atas berasal dari login UtiClass terakhir yang tercatat di server. “Belum pernah masuk” berarti siswa belum pernah login, sehingga pemetaannya belum bisa dipastikan—bukan berarti pasti gagal. Siswa yang benar-benar tanpa pemetaan unik akan ditolak saat membuka Asesmen dan perlu diselesaikan admin sebelum pilot.
        </p>
      </div>
    </div>
  )
}
