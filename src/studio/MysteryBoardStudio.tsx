import { useEffect, useState, type FormEvent } from 'react'
import { mysteryBoardApi, mysteryBoardError, type MysteryBoardBank, type MysteryBoardConfigInput, type MysteryBoardPreset } from '../services/mystery-board-api'
import { MYSTERY_BOARD_DEFAULT_CONFIG, mysteryBoardQuestionNeeds, mysteryBoardTopic } from '../games/papan-kuis/mystery-board-setup'
import { MysteryPrizeFields } from '../games/papan-kuis/MysteryPrizeFields'
import { Icon } from '../ui/Icon'
import { useUi } from '../ui/UiContext'
import { useUnsavedChanges } from '../ui/use-unsaved-changes'
import './mystery-board-studio.css'

const LEVELS = { easy: 'Mudah', medium: 'Sedang', hard: 'Sulit' } as const
const BOARD_SIZES = [2, 3, 4, 5, 6]
const BANK_STUDIO = '/?view=studio&game=question-bank'

function newPreset(bankId: string | null = null): MysteryBoardPreset {
  return { id: crypto.randomUUID(), title: '', bank_id: bankId, easy_target: null, config: MYSTERY_BOARD_DEFAULT_CONFIG }
}

export function MysteryBoardStudio() {
  const [draft, setDraft] = useState(() => newPreset(new URLSearchParams(window.location.search).get('bank')))
  const [baseline, setBaseline] = useState(draft)
  const [presets, setPresets] = useState<MysteryBoardPreset[] | null>(null)
  const [banks, setBanks] = useState<MysteryBoardBank[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(0)
  const { confirm, requestNavigation } = useUi()
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline)
  useUnsavedChanges(dirty)

  useEffect(() => {
    let active = true
    setLoadError('')
    Promise.allSettled([mysteryBoardApi.presets(), mysteryBoardApi.banks()]).then(([stored, availableBanks]) => {
      if (!active) return
      if (stored.status === 'fulfilled') setPresets(stored.value)
      if (availableBanks.status === 'fulfilled') setBanks(availableBanks.value)
      setLoadError(
        stored.status === 'rejected' ? `Preset belum dapat dimuat. ${mysteryBoardError(stored.reason)}`
          : availableBanks.status === 'rejected' ? `Bank Soal belum dapat dimuat. ${mysteryBoardError(availableBanks.reason)}`
            : '',
      )
    })
    return () => { active = false }
  }, [retry])

  const config = draft.config
  const bank = banks?.find((item) => item.id === draft.bank_id) ?? null
  const topic = mysteryBoardTopic(bank, config.topic_filter)
  const missingBank = Boolean(draft.bank_id && !bank)
  const missingTopic = Boolean(config.topic_filter && !topic)
  const { total, bombs } = mysteryBoardQuestionNeeds(config)
  const hard = config.prefer_hard_bombs ? bombs : 0
  const easyLimit = total - hard
  const easy = draft.easy_target ?? Math.ceil(easyLimit / 2)
  const targets = { easy, medium: easyLimit - easy, hard }
  const stock = config.topic_filter ? topic?.difficulty_counts : bank?.difficulty_counts
  const totalStock = config.topic_filter ? topic?.count : bank?.pg_count
  const reserve = totalStock === undefined ? null : Math.max(0, totalStock - total)
  const editing = presets?.some((preset) => preset.id === draft.id) ?? false

  const selectDraft = (next: MysteryBoardPreset) => {
    setDraft(next)
    setBaseline(next)
    setActionError('')
    setNotice('')
  }

  const editConfig = (patch: Partial<MysteryBoardConfigInput>) => {
    setDraft((current) => {
      const next = { ...current.config, ...patch }
      next.bombs_per_team = next.risk === 'easy' ? 0 : Math.max(1, Math.min(next.tiles_per_team - 1, next.bombs_per_team))
      const needs = mysteryBoardQuestionNeeds(next)
      const easyCap = needs.total - (next.prefer_hard_bombs ? needs.bombs : 0)
      return { ...current, config: next, easy_target: current.easy_target === null ? null : Math.min(current.easy_target, easyCap) }
    })
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setNotice('')
    setActionError('')
    if (draft.title.trim().length < 3) {
      setActionError('Nama preset minimal 3 karakter.')
      return
    }
    setBusy(true)
    try {
      const payload = { ...draft, title: draft.title.trim() }
      const result = await (editing ? mysteryBoardApi.updatePreset(payload) : mysteryBoardApi.createPreset(payload))
      selectDraft(result)
      setPresets((current) => [result, ...(current ?? []).filter((item) => item.id !== result.id)])
      setNotice('Preset tersimpan di akun.')
    } catch (err) {
      setActionError(mysteryBoardError(err))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (preset: MysteryBoardPreset) => {
    if (!await confirm({ title: 'Hapus preset?', message: `Preset “${preset.title}” akan dihapus dari akun. Sesi yang sudah dibuat tetap tersedia.`, confirmLabel: 'Hapus preset', danger: true })) return
    setBusy(true)
    setActionError('')
    setNotice('')
    try {
      await mysteryBoardApi.removePreset(preset.id)
      setPresets((current) => current?.filter((item) => item.id !== preset.id) ?? [])
      if (draft.id === preset.id) selectDraft(newPreset())
      setNotice('Preset dihapus.')
    } catch (err) {
      setActionError(mysteryBoardError(err))
    } finally {
      setBusy(false)
    }
  }

  return <div className="mb-studio">
    <div className="mb-studio-actions">
      <a className="studio-button" href={BANK_STUDIO}><Icon name="layers" />Bank Soal</a>
      <a className="studio-button" href="/?view=studio&section=reports&kind=mystery-board"><Icon name="trophy" />Laporan Mystery Board</a>
    </div>
    {loadError && <div className="studio-state"><p role="alert">{loadError}</p><button type="button" className="studio-button" onClick={() => setRetry(retry + 1)}>Coba lagi</button></div>}
    <section className="studio-panel" aria-labelledby="mb-preset-list">
      <div className="studio-panel-heading">
        <h2 id="mb-preset-list">Preset saya</h2>
        <button type="button" className="studio-button" disabled={busy} onClick={() => void requestNavigation(() => selectDraft(newPreset()))}>
          <Icon name="plus" />Preset baru
        </button>
      </div>
      {!presets && !loadError && <p role="status">Memuat preset…</p>}
      {presets?.length === 0 && <p>Siapkan format papan dan simpan untuk dipakai lagi di kelas.</p>}
      {Boolean(presets?.length) && <ul className="studio-pack-list">
        {presets?.map((preset) => <li className="studio-pack-card" key={preset.id}>
          <div className="studio-pack-main">
            <h3>{preset.title}</h3>
            <p className="studio-pack-meta">{preset.config.team_count} tim · {preset.config.rounds} babak · {mysteryBoardQuestionNeeds(preset.config).total} PG</p>
          </div>
          <div className="studio-pack-actions">
            <button type="button" className="studio-button" aria-pressed={draft.id === preset.id} disabled={busy} onClick={() => {
              if (draft.id !== preset.id) void requestNavigation(() => selectDraft(preset))
            }}>Edit preset</button>
            <a className="studio-button" href={`/?game=mystery-board&preset=${encodeURIComponent(preset.id)}`}><Icon name="monitor" />Buka di layar kelas</a>
            <button type="button" className="studio-button" aria-label={`Hapus preset ${preset.title}`} disabled={busy} onClick={() => void remove(preset)}>Hapus</button>
          </div>
        </li>)}
      </ul>}
    </section>

    <form className="mb-studio-editor" onSubmit={(event) => void save(event)}>
      <section className="studio-panel" aria-labelledby="mb-preset-editor">
        <h2 id="mb-preset-editor">{editing ? 'Edit preset' : 'Buat preset'}</h2>
        <fieldset className="mb-studio-fields" disabled={busy}>
          <div className="studio-field">
            <label htmlFor="mb-preset-title">Nama preset</label>
            <input id="mb-preset-title" required minLength={3} maxLength={120} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
          </div>
          <div className="mb-studio-field-grid">
            <div className="studio-field">
              <label htmlFor="mb-preset-size">Jumlah tim</label>
              <select id="mb-preset-size" value={config.team_count} onChange={(event) => editConfig({ team_count: Number(event.target.value) })}>
                {BOARD_SIZES.map((count) => <option key={count} value={count}>{count} tim</option>)}
              </select>
            </div>
            <div className="studio-field">
              <label htmlFor="mb-preset-tiles">Petak per tim per babak</label>
              <select id="mb-preset-tiles" value={config.tiles_per_team} onChange={(event) => editConfig({ tiles_per_team: Number(event.target.value) })}>
                {BOARD_SIZES.map((count) => <option key={count} value={count}>{count} petak</option>)}
              </select>
            </div>
            <div className="studio-field">
              <label htmlFor="mb-preset-rounds">Babak</label>
              <select id="mb-preset-rounds" value={config.rounds} onChange={(event) => editConfig({ rounds: event.target.value === '1' ? 1 : 2 })}>
                <option value={1}>1 babak</option><option value={2}>2 babak</option>
              </select>
            </div>
            <div className="studio-field">
              <label htmlFor="mb-preset-risk">Mode risiko</label>
              <select id="mb-preset-risk" value={config.risk} onChange={(event) => editConfig({ risk: event.target.value === 'easy' ? 'easy' : 'medium' })}>
                <option value="medium">Waspada</option><option value="easy">Santai</option>
              </select>
            </div>
            {config.risk === 'medium' && <div className="studio-field">
              <label htmlFor="mb-preset-bombs">Bom per tim di babak 1</label>
              <select id="mb-preset-bombs" value={config.bombs_per_team} onChange={(event) => editConfig({ bombs_per_team: Number(event.target.value) })}>
                {Array.from({ length: config.tiles_per_team - 1 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1} bom</option>)}
              </select>
            </div>}
          </div>
          {config.risk === 'medium' && <label className="mb-studio-checkbox">
            <input type="checkbox" checked={config.prefer_hard_bombs} onChange={(event) => editConfig({ prefer_hard_bombs: event.target.checked })} />
            Utamakan soal Sulit untuk petak bom
          </label>}
          <MysteryPrizeFields name={config.prize_name ?? null} onChange={(prize_name) => editConfig({ prize_name })} />
          <details className="mb-studio-details">
            <summary>Poin dan durasi</summary>
            <div className="mb-studio-field-grid">
              <div className="studio-field">
                <label htmlFor="mb-preset-points">Poin dasar benar</label>
                <input id="mb-preset-points" type="number" required min={10} max={500} step={10} value={config.points_per_question} onChange={(event) => editConfig({ points_per_question: Number(event.target.value) })} />
              </div>
              <div className="studio-field">
                <label htmlFor="mb-preset-penalty">Penalti salah biasa</label>
                <input id="mb-preset-penalty" type="number" required min={0} max={500} step={10} value={config.wrong_penalty} onChange={(event) => editConfig({ wrong_penalty: Number(event.target.value) })} />
              </div>
              <div className="studio-field">
                <label htmlFor="mb-preset-time">Durasi bawaan (detik)</label>
                <input id="mb-preset-time" type="number" required min={10} max={300} value={config.seconds_per_question} onChange={(event) => editConfig({ seconds_per_question: Number(event.target.value) })} />
              </div>
              <div className="studio-field">
                <label htmlFor="mb-preset-time-mode">Pengaturan durasi</label>
                <select id="mb-preset-time-mode" value={config.timing_mode} onChange={(event) => editConfig({ timing_mode: event.target.value === 'fixed' ? 'fixed' : 'question' })}>
                  <option value="question">Ikuti durasi tiap soal</option><option value="fixed">Seragam untuk semua soal</option>
                </select>
              </div>
            </div>
          </details>
        </fieldset>
      </section>

      <section className="studio-panel" aria-labelledby="mb-preset-stock">
        <h2 id="mb-preset-stock">Kebutuhan Bank Soal</h2>
        <p>{total} soal pilihan ganda · {bombs} petak bom · {config.team_count} cadangan yang disarankan untuk Sudden Death</p>
        <fieldset className="mb-studio-fields" disabled={busy}>
          <div className="mb-studio-field-grid">
            <div className="studio-field">
              <label htmlFor="mb-preset-bank">Bank Soal terbit</label>
              <select id="mb-preset-bank" value={draft.bank_id ?? ''} disabled={!banks} onChange={(event) => {
                setDraft({ ...draft, bank_id: event.target.value || null, config: { ...config, topic_filter: null } })
              }}>
                <option value="">Pilih saat menyiapkan sesi</option>
                {missingBank && <option value={draft.bank_id ?? ''} disabled>Bank preset tidak tersedia</option>}
                {banks?.map((item) => <option key={item.id} value={item.id}>{item.title} · {item.pg_count} PG</option>)}
              </select>
            </div>
            {bank && <div className="studio-field">
              <label htmlFor="mb-preset-topic">Topik</label>
              <select id="mb-preset-topic" value={topic?.name ?? config.topic_filter ?? ''} onChange={(event) => editConfig({ topic_filter: event.target.value || null })}>
                <option value="">Semua topik</option>
                {missingTopic && <option value={config.topic_filter ?? ''} disabled>Topik preset tidak tersedia</option>}
                {bank.topics.map((item) => <option key={item.name} value={item.name}>{item.name} · {item.count} PG</option>)}
              </select>
            </div>}
          </div>
          <div className="studio-field mb-studio-target">
            <label htmlFor="mb-preset-easy">Target soal Mudah</label>
            <input id="mb-preset-easy" type="number" min={0} max={easyLimit} value={draft.easy_target ?? ''} placeholder={String(easy)} onChange={(event) => setDraft({ ...draft, easy_target: event.target.value === '' ? null : Number(event.target.value) })} />
          </div>
        </fieldset>
        <table className="mb-studio-stock">
          <thead><tr><th>Tingkat</th><th>Target</th><th>Stok</th><th>Kurang</th></tr></thead>
          <tbody>{(Object.keys(LEVELS) as Array<keyof typeof LEVELS>).map((level) => <tr key={level}>
            <th scope="row">{LEVELS[level]}</th>
            <td>{targets[level]}</td>
            <td>{stock?.[level] ?? '—'}</td>
            <td>{stock ? Math.max(0, targets[level] - stock[level]) : '—'}</td>
          </tr>)}</tbody>
        </table>
        <div className="mb-studio-stock-status" role="status">
          {!bank && 'Pilih bank terbit untuk membandingkan stok dengan target.'}
          {bank && missingTopic && 'Pilih topik yang masih tersedia di bank ini.'}
          {totalStock !== undefined && (totalStock < total
            ? `Bank masih kurang ${total - totalStock} PG untuk memulai.`
            : `Bank bisa dimainkan. Tersedia ${reserve} soal cadangan.`)}
          {hard > 0 && stock && stock.hard < hard && ' Petak bom yang kekurangan soal Sulit memakai soal Sedang, lalu Mudah.'}
        </div>
        <p>Target Sulit mengikuti jumlah bom saat prioritas Sulit aktif. Target Sedang mengisi sisa setelah target Mudah dan Sulit. Gunakan jumlah ini sebagai acuan saat menulis atau mengimpor soal.</p>
        {bank?.is_owner && <a className="studio-button" href={`${BANK_STUDIO}&pack=${encodeURIComponent(bank.id)}`}>Edit bank di Studio</a>}
      </section>
      <div className="mb-studio-actions">
        <button type="submit" className="studio-button studio-button-primary" disabled={busy || !presets || missingBank || missingTopic}>
          <Icon name="check" />{busy ? 'Memproses…' : 'Simpan preset'}
        </button>
        {notice && <span role="status">{notice}</span>}
        {actionError && <span className="studio-error" role="alert">{actionError}</span>}
      </div>
    </form>
  </div>
}
