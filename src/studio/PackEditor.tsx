import { useUi } from '../ui/UiContext'
import { useUnsavedChanges } from '../ui/use-unsaved-changes'
import { Icon } from '../ui/Icon'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { playApi, PlayApiError, type PackVisibility, type StudioPack, type StudioQuestion } from '../services/play-api'

type Props = {
  packId: string
  organizations: Array<{ id: string; name: string }>
  onChanged: (pack: StudioPack) => void
  onExit: () => void
}

type QuestionDraft = {
  question_text: string
  option_a: string
  option_b: string
  correct_option: 'A' | 'B'
  explanation: string
  difficulty: number
}

const EMPTY_QUESTION: QuestionDraft = {
  question_text: '',
  option_a: '',
  option_b: '',
  correct_option: 'A',
  explanation: '',
  difficulty: 1,
}

const VISIBILITY_LABEL: Record<PackVisibility, string> = {
  private: 'Privat',
  unlisted: 'Tautan saja',
  organization: 'Organisasi',
  public: 'Publik',
}

function errorMessage(error: unknown): string {
  if (error instanceof PlayApiError && error.details) return Object.values(error.details).flat()[0] ?? error.message
  return error instanceof Error ? error.message : 'Terjadi kesalahan. Coba lagi.'
}

export function PackEditor({ packId, organizations, onChanged, onExit }: Props) {
  const { requestNavigation, confirm } = useUi()
  const notifyChange = useRef(onChanged)
  notifyChange.current = onChanged

  const [pack, setPack] = useState<StudioPack | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const [metaDirty, setMetaDirty] = useState(false)
  const [questionDirty, setQuestionDirty] = useState(false)
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null)
  const [meta, setMeta] = useState({ name: '', description: '', subject: '', grade_level: '', visibility: 'private' as PackVisibility, organization_id: '' })
  const [question, setQuestion] = useState<QuestionDraft>(EMPTY_QUESTION)

  const load = useCallback(async (preserveMetadata = false) => {
    setLoading(true)
    setError(null)
    try {
      const data = await playApi.pack(packId)
      setPack(data)
      if (!preserveMetadata) {
        setMeta({
          name: data.name,
          description: data.description ?? '',
          subject: data.subject ?? '',
          grade_level: data.grade_level ?? '',
          visibility: data.visibility,
          organization_id: data.organization?.id ?? '',
        })
        setMetaDirty(false)
      }
      notifyChange.current(data)
    } catch (loadError: unknown) {
      setError(errorMessage(loadError))
    } finally {
      setLoading(false)
    }
  }, [packId])

  useEffect(() => {
    void load()
  }, [load])

  const hasUnsavedChanges = metaDirty || questionDirty

  useUnsavedChanges(hasUnsavedChanges)

  const exitEditor = () => { void requestNavigation(onExit) }

  const applyPack = (updated: StudioPack) => {
    setPack(updated)
    notifyChange.current(updated)
  }

  const saveMetadata = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    if (meta.name.trim().length < 3) { setError('Nama paket minimal 3 karakter.'); return }
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await playApi.updatePack(packId, {
        name: meta.name,
        description: meta.description.trim() === '' ? null : meta.description,
        subject: meta.subject.trim() === '' ? null : meta.subject,
        grade_level: meta.grade_level.trim() === '' ? null : meta.grade_level,
        visibility: meta.visibility,
        organization_id: meta.visibility === 'organization' ? meta.organization_id || null : null,
      })
      applyPack(updated)
      setMetaDirty(false)
      setNotice('Detail paket tersimpan.')
    } catch (saveError: unknown) {
      setError(errorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  const submitQuestion = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    if (question.question_text.trim().length < 3 || !question.option_a.trim() || !question.option_b.trim()) { setError('Isi pertanyaan minimal 3 karakter dan kedua pilihan jawaban.'); return }
    if (question.option_a.trim().toLocaleLowerCase() === question.option_b.trim().toLocaleLowerCase()) { setError('Opsi A dan Opsi B harus berbeda.'); return }
    setSaving(true)
    setError(null)
    setNotice(null)

    const payload = {
      question_text: question.question_text.trim(),
      option_a: question.option_a.trim(),
      option_b: question.option_b.trim(),
      correct_option: question.correct_option,
      explanation: question.explanation.trim() === '' ? null : question.explanation.trim(),
      difficulty: question.difficulty,
    }

    try {
      if (editingQuestionId) {
        await playApi.updateQuestion(packId, editingQuestionId, payload)
      } else {
        await playApi.createQuestion(packId, payload)
      }
      setEditingQuestionId(null)
      setQuestion(EMPTY_QUESTION)
      setQuestionDirty(false)
      setNotice(editingQuestionId ? 'Soal diperbarui.' : 'Soal ditambahkan.')
      await load(true)
    } catch (saveError: unknown) {
      setError(errorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  const removeQuestion = async (questionId: string) => {
    if (saving || !await confirm({ title: 'Hapus soal?', message: 'Soal ini akan dihapus dari paket. Isian soal lain tetap dipertahankan.', confirmLabel: 'Hapus soal', danger: true })) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      await playApi.deleteQuestion(packId, questionId)
      if (editingQuestionId === questionId) {
        setEditingQuestionId(null)
        setQuestion(EMPTY_QUESTION)
        setQuestionDirty(false)
      }
      setNotice('Soal dihapus.')
      await load(true)
    } catch (saveError: unknown) {
      setError(errorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  const moveQuestion = async (index: number, direction: -1 | 1) => {
    if (saving) return
    const questions = [...(pack?.questions ?? [])]
    const target = index + direction
    if (target < 0 || target >= questions.length) return

    const swapped = [...questions]
    const current = swapped[index]
    const other = swapped[target]
    if (!current || !other) return
    swapped[index] = other
    swapped[target] = current

    setSaving(true)
    setError(null)
    try {
      const ordered = await playApi.reorderQuestions(packId, swapped.map((item) => item.id))
      if (pack) applyPack({ ...pack, questions: ordered })
      setNotice('Urutan soal diperbarui.')
    } catch (saveError: unknown) {
      setError(errorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  const discardQuestion = async () => !questionDirty || await confirm({ title: 'Perubahan soal belum disimpan', message: 'Simpan soal terlebih dahulu atau buang perubahan untuk melanjutkan. Detail paket tetap dipertahankan.', confirmLabel: 'Buang perubahan soal', cancelLabel: 'Tetap mengedit', danger: true })

  const startEdit = async (item: StudioQuestion) => {
    if (saving || !await discardQuestion()) return
    setEditingQuestionId(item.id)
    setQuestion({
      question_text: item.question_text,
      option_a: item.option_a,
      option_b: item.option_b,
      correct_option: item.correct_option ?? 'A',
      explanation: item.explanation ?? '',
      difficulty: item.difficulty,
    })
    setQuestionDirty(false)
    setNotice(null)
    document.getElementById('question-text')?.focus()
  }

  const cancelEdit = async () => {
    if (saving || !await discardQuestion()) return
    setEditingQuestionId(null)
    setQuestion(EMPTY_QUESTION)
    setQuestionDirty(false)
  }

  const runLifecycle = async (action: 'publish' | 'archive' | 'restore') => {
    if (saving) return
    if (hasUnsavedChanges) { setError('Simpan detail paket dan soal sebelum mengubah status paket.'); return }
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updated = action === 'publish'
        ? await playApi.publishPack(packId)
        : action === 'archive'
          ? await playApi.archivePack(packId)
          : await playApi.restorePack(packId)
      applyPack(updated)
      setNotice(action === 'publish' ? 'Paket diterbitkan.' : action === 'archive' ? 'Paket diarsipkan.' : 'Paket dipulihkan ke draf.')
    } catch (saveError: unknown) {
      setError(errorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  if (loading && !pack) return <p className="studio-state" role="status">Memuat editor…</p>
  if (!pack) return <p className="studio-error" role="alert">{error ?? 'Paket tidak ditemukan.'}</p>

  const questions = pack.questions ?? []
  const archived = pack.status === 'archived'
  const activeCount = pack.active_questions_count ?? 0

  if (!pack.can_edit) {
    return (
      <section className="studio-editor" aria-label={`Detail paket ${pack.name}`}>
        <div className="studio-editor-head">
          <button type="button" className="studio-button" onClick={onExit}><Icon name="arrowLeft" />Kembali</button>
          <div>
            <span className={`studio-status studio-status-${pack.status}`}>{{ draft: 'Draf', published: 'Terbit', archived: 'Diarsipkan' }[pack.status]}</span>
            <h2>{pack.name}</h2>
            <p className="studio-pack-slug">/{pack.slug} · {VISIBILITY_LABEL[pack.visibility]}</p>
          </div>
        </div>
        <p className="studio-notice">Mode baca saja. Kunci jawaban tetap disembunyikan untuk pengunjung dan non-pemilik.</p>
        <div className="studio-preview" aria-label="Pratinjau paket publik">
          {questions.map((item, index) => (
            <article className="studio-preview-card" key={item.id}>
              <span className="studio-preview-count">Soal {index + 1} / {questions.length}</span>
              <p className="studio-preview-question">{item.question_text}</p>
              <div className="studio-preview-options">
                <div><strong>A</strong><span>{item.option_a}</span></div>
                <div><strong>B</strong><span>{item.option_b}</span></div>
              </div>
            </article>
          ))}
        </div>
      </section>
    )
  }

  return (
    <section className="studio-editor" aria-label={`Editor paket ${pack.name}`}>
      <div className="studio-editor-head">
        <button type="button" className="studio-button" disabled={saving} onClick={exitEditor}><Icon name="arrowLeft" />Kembali</button>
        <div>
          <span className={`studio-status studio-status-${pack.status}`}>{{ draft: 'Draf', published: 'Terbit', archived: 'Diarsipkan' }[pack.status]}</span>
          <h2>{pack.name}</h2>
          <p className="studio-pack-slug">/{pack.slug} · {VISIBILITY_LABEL[pack.visibility]}</p>
        </div>
        <div className="studio-editor-actions">
          <button type="button" className="studio-button" disabled={saving} onClick={() => setPreviewing((value) => !value)}>
            {previewing ? 'Tutup pratinjau' : 'Pratinjau'}
          </button>
          {pack.can_publish && pack.status === 'draft' && (
            <button type="button" className="studio-button studio-button-primary" disabled={saving || hasUnsavedChanges || activeCount < 5} onClick={() => void runLifecycle('publish')}>
              Terbitkan
            </button>
          )}
          {pack.can_publish && pack.status === 'published' && (
            <button type="button" className="studio-button" disabled={saving || hasUnsavedChanges} onClick={() => void runLifecycle('archive')}>Arsipkan</button>
          )}
          {pack.can_publish && pack.status === 'archived' && (
            <button type="button" className="studio-button" disabled={saving || hasUnsavedChanges} onClick={() => void runLifecycle('restore')}>Pulihkan</button>
          )}
        </div>
      </div>

      {error && <p className="studio-error" role="alert">{error}</p>}
      <p className="studio-save-state" role="status">{saving ? 'Menyimpan…' : hasUnsavedChanges ? `${metaDirty ? 'Detail paket belum disimpan. ' : ''}${questionDirty ? 'Soal belum disimpan. ' : ''}Simpan perubahan sebelum menerbitkan.` : 'Semua perubahan tersimpan.'}</p>
      {notice && <p className="studio-notice" role="status">{notice}</p>}
      {archived && <p className="studio-notice" role="status">Paket diarsipkan. Pulihkan dulu untuk mengedit.</p>}
      {pack.status === 'draft' && activeCount < 5 && (
        <p className="studio-notice" role="status">
          Minimal 5 soal aktif untuk menerbitkan paket (saat ini {activeCount}).
        </p>
      )}

      {previewing ? (
        <div className="studio-preview" aria-label="Pratinjau paket">
          {questions.map((item, index) => (
            <article className="studio-preview-card" key={item.id}>
              <span className="studio-preview-count">Soal {index + 1} / {questions.length}</span>
              <p className="studio-preview-question">{item.question_text}</p>
              <div className="studio-preview-options">
                <div className={item.correct_option === 'A' ? 'is-correct' : ''}>
                  <strong>A</strong><span>{item.option_a}</span>
                </div>
                <div className={item.correct_option === 'B' ? 'is-correct' : ''}>
                  <strong>B</strong><span>{item.option_b}</span>
                </div>
              </div>
              {item.correct_option && item.explanation && (
                <p className="studio-preview-explanation">
                  Kunci {item.correct_option}: {item.explanation}
                </p>
              )}
            </article>
          ))}
          {questions.length === 0 && <p className="studio-state">Belum ada soal untuk dipratinjau.</p>}
        </div>
      ) : (
        <>
          <form className="studio-form" onSubmit={saveMetadata}>
            <p className="studio-pack-meta">Kolom bertanda * wajib diisi. Simpan detail paket dan setiap soal secara terpisah.</p>
            <h3>Detail paket</h3>
            <div className="studio-field">
              <label htmlFor="pack-name">Nama paket *</label>
              <input id="pack-name" required minLength={3} aria-label="Nama paket" value={meta.name} maxLength={120} disabled={archived || saving}
                onChange={(event) => { setMeta((current) => ({ ...current, name: event.target.value })); setMetaDirty(true) }} />
            </div>
            <div className="studio-field">
              <label htmlFor="pack-description">Deskripsi</label>
              <textarea id="pack-description" value={meta.description} maxLength={500} disabled={archived || saving}
                onChange={(event) => { setMeta((current) => ({ ...current, description: event.target.value })); setMetaDirty(true) }} />
            </div>
            <div className="studio-field-row">
              <div className="studio-field">
                <label htmlFor="pack-subject">Mata pelajaran</label>
                <input id="pack-subject" value={meta.subject} maxLength={64} disabled={archived || saving}
                  onChange={(event) => { setMeta((current) => ({ ...current, subject: event.target.value })); setMetaDirty(true) }} />
              </div>
              <div className="studio-field">
                <label htmlFor="pack-grade">Jenjang</label>
                <input id="pack-grade" value={meta.grade_level} maxLength={64} disabled={archived || saving}
                  onChange={(event) => { setMeta((current) => ({ ...current, grade_level: event.target.value })); setMetaDirty(true) }} />
              </div>
              <div className="studio-field">
                <label htmlFor="pack-visibility">Visibilitas</label>
                <select id="pack-visibility" value={meta.visibility} disabled={archived || saving}
                  onChange={(event) => {
                    const visibility = event.target.value as PackVisibility
                    setMeta((current) => ({
                      ...current,
                      visibility,
                      organization_id: visibility === 'organization' && current.organization_id === ''
                        ? organizations[0]?.id ?? ''
                        : current.organization_id,
                    }))
                    setMetaDirty(true)
                  }}>
                  {(Object.keys(VISIBILITY_LABEL) as PackVisibility[]).map((value) => (
                    <option key={value} value={value}>{VISIBILITY_LABEL[value]}</option>
                  ))}
                </select>
              </div>
              {meta.visibility === 'organization' && (
                <div className="studio-field">
                  <label htmlFor="pack-organization">Organisasi</label>
                  <select id="pack-organization" value={meta.organization_id} disabled={archived || saving}
                    onChange={(event) => { setMeta((current) => ({ ...current, organization_id: event.target.value })); setMetaDirty(true) }}>
                    <option value="">Pilih organisasi</option>
                    {organizations.map((organization) => (
                      <option key={organization.id} value={organization.id}>{organization.name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <button className="studio-button studio-button-primary" type="submit" disabled={saving || archived}>
              {saving ? 'Menyimpan…' : 'Simpan detail paket'}
            </button>
          </form>

          <form className="studio-form" onSubmit={submitQuestion}>
            <h3>{editingQuestionId ? 'Edit soal' : 'Tambah soal'}</h3>
            <div className="studio-field">
              <label htmlFor="question-text">Pertanyaan *</label>
              <textarea id="question-text" required minLength={3} aria-label="Pertanyaan" value={question.question_text} maxLength={1000} disabled={archived || saving}
                onChange={(event) => { setQuestion((current) => ({ ...current, question_text: event.target.value })); setQuestionDirty(true) }} />
            </div>
            <div className="studio-field-row">
              <div className="studio-field">
                <label htmlFor="option-a">Opsi A *</label>
                <input id="option-a" required aria-label="Opsi A" value={question.option_a} maxLength={200} disabled={archived || saving}
                  onChange={(event) => { setQuestion((current) => ({ ...current, option_a: event.target.value })); setQuestionDirty(true) }} />
              </div>
              <div className="studio-field">
                <label htmlFor="option-b">Opsi B *</label>
                <input id="option-b" required aria-label="Opsi B" value={question.option_b} maxLength={200} disabled={archived || saving}
                  onChange={(event) => { setQuestion((current) => ({ ...current, option_b: event.target.value })); setQuestionDirty(true) }} />
              </div>
            </div>
            <fieldset className="studio-field studio-answer-key">
              <legend>Jawaban benar</legend>
              <label><input type="radio" name="correct-option" value="A" checked={question.correct_option === 'A'}
                disabled={archived || saving}
                onChange={() => { setQuestion((current) => ({ ...current, correct_option: 'A' })); setQuestionDirty(true) }} /> Opsi A</label>
              <label><input type="radio" name="correct-option" value="B" checked={question.correct_option === 'B'}
                disabled={archived || saving}
                onChange={() => { setQuestion((current) => ({ ...current, correct_option: 'B' })); setQuestionDirty(true) }} /> Opsi B</label>
            </fieldset>
            <div className="studio-field-row">
              <div className="studio-field">
                <label htmlFor="question-explanation">Penjelasan</label>
                <textarea id="question-explanation" value={question.explanation} maxLength={1000} disabled={archived || saving}
                  onChange={(event) => { setQuestion((current) => ({ ...current, explanation: event.target.value })); setQuestionDirty(true) }} />
              </div>
              <div className="studio-field">
                <label htmlFor="question-difficulty">Tingkat kesulitan</label>
                <select id="question-difficulty" value={question.difficulty} disabled={archived || saving}
                  onChange={(event) => { setQuestion((current) => ({ ...current, difficulty: Number(event.target.value) })); setQuestionDirty(true) }}>
                  <option value={1}>Mudah</option>
                  <option value={2}>Sedang</option>
                  <option value={3}>Sulit</option>
                </select>
              </div>
            </div>
            <div className="studio-form-actions">
              <button className="studio-button studio-button-primary" type="submit" disabled={saving || archived}>
                {editingQuestionId ? 'Simpan soal' : 'Tambah soal'}
              </button>
              {(editingQuestionId || questionDirty) && (
                <button className="studio-button" type="button" disabled={saving} onClick={() => void cancelEdit()}>Batal</button>
              )}
            </div>
          </form>

          <ol className="studio-question-list">
            {questions.map((item, index) => (
              <li key={item.id} className="studio-question-card">
                <div className="studio-question-head">
                  <span className="studio-question-position">{index + 1}</span>
                  <strong>{item.question_text}</strong>
                </div>
                <div className="studio-question-options">
                  <span className={item.correct_option === 'A' ? 'is-correct' : ''}><b>A</b> {item.option_a}</span>
                  <span className={item.correct_option === 'B' ? 'is-correct' : ''}><b>B</b> {item.option_b}</span>
                </div>
                <div className="studio-question-actions">
                  <button type="button" className="studio-button" disabled={archived || saving || index === 0}
                    onClick={() => void moveQuestion(index, -1)}>Naik</button>
                  <button type="button" className="studio-button" disabled={archived || saving || index === questions.length - 1}
                    onClick={() => void moveQuestion(index, 1)}>Turun</button>
                  <button type="button" className="studio-button" disabled={archived || saving}
                    onClick={() => void startEdit(item)}>Edit</button>
                  <button type="button" className="studio-button studio-button-danger" disabled={archived || saving}
                    onClick={() => void removeQuestion(item.id)}>Hapus</button>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  )
}
