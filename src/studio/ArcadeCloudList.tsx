import { useEffect, useRef, useState } from 'react'
import { arcadeApi, arcadeChallengePath, arcadeReportPath, type ArcadeCloudSummary } from '../services/arcade-api'
import { ArcadeShareButton } from '../games/arcade/ArcadeShareDialog'
import { useUi } from '../ui/UiContext'
import { Icon } from '../ui/Icon'
import { StudioArchiveActions } from './StudioArchiveActions'
import { ArcadeLibraryCard } from './ArcadeLibraryCard'
import { ArcadePackAccessDialog } from './ArcadePackAccessDialog'

type PackKind = 'all' | 'arcade' | 'assessment' | 'remedial'

function packKind(pack: ArcadeCloudSummary): Exclude<PackKind, 'all'> {
  if (pack.flow?.mode !== 'assessment') return 'arcade'
  return pack.assessment?.standalone_remedial === true ? 'remedial' : 'assessment'
}

const PACK_KIND_LABELS: Record<Exclude<PackKind, 'all'>, string> = {
  arcade: 'Arcade',
  assessment: 'Asesmen',
  remedial: 'Remedial',
}

export function ArcadeCloudList({ onOpen }: { onOpen: (id: string) => void }) {
  const [packs, setPacks] = useState<ArcadeCloudSummary[]>([])
  const [error, setError] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [operation, setOperation] = useState<'confirm' | 'archive' | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState(''), [status, setStatus] = useState('active'), [kind, setKind] = useState<PackKind>('all'), [notice, setNotice] = useState('')
  const [accessPack, setAccessPack] = useState<ArcadeCloudSummary | null>(null)
  const [lockingId, setLockingId] = useState<string | null>(null)
  const selectAll = useRef<HTMLInputElement>(null)
  const busy = operation !== null || lockingId !== null
  const filtered = packs.filter(pack => (kind === 'all' || packKind(pack) === kind) && (status === 'all' || (status === 'active' ? pack.status !== 'archived' : status === 'locked' ? pack.status === 'published' && !!pack.is_locked : pack.status === status)) && `${pack.title} ${pack.subject}`.toLocaleLowerCase('id').includes(search.trim().toLocaleLowerCase('id')))
  const selectable = filtered.filter(pack => pack.status !== 'archived')
  const selectedCount = selectable.filter(pack => selected.has(pack.id)).length
  const { confirm } = useUi()
  useEffect(() => {
    let active = true
    void arcadeApi.packs().then((value) => { if (active) { setPacks(value); setSelected(new Set()); setError(''); setLoaded(true) } }).catch(() => { if (active) { setError('Paket akun belum dapat dimuat. Draf browser tetap dapat dibuka di bawah.'); setLoaded(true) } })
    return () => { active = false }
  }, [attempt])
  useEffect(() => { if (selectAll.current) selectAll.current.indeterminate = selectedCount > 0 && selectedCount < selectable.length }, [selectedCount, selectable.length])
  const toggleLock = async (pack: ArcadeCloudSummary) => {
    if (busy || pack.status !== 'published') return
    const nextLocked = !pack.is_locked
    setLockingId(pack.id); setError(''); setNotice('')
    try {
      const updated = await arcadeApi.updateAccess(pack.id, { revision: pack.revision, is_locked: nextLocked })
      setPacks(current => current.map(item => item.id === updated.id ? { ...item, ...updated } : item))
      setNotice(nextLocked
        ? `Paket “${updated.title}” dikunci. Percobaan baru siswa ditahan hingga dibuka kembali.`
        : `Paket “${updated.title}” dibuka kembali sesuai pengaturan akses & jadwalnya.`)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Status kunci paket belum dapat diubah. Muat ulang daftar lalu coba lagi.')
    } finally {
      setLockingId(null)
    }
  }
  const archive = async (targets: ArcadeCloudSummary[]) => {
    if (busy || targets.length === 0) return
    setOperation('confirm'); setError(''); setNotice('')
    try {
      if (!await confirm({ title: `Arsipkan ${targets.length} paket?`, message: 'Paket yang dipilih tidak lagi menerima putaran baru. Riwayat dan putaran yang sudah dimulai tetap tersedia.', confirmLabel: 'Arsipkan', cancelLabel: 'Batal', danger: true })) return
      setOperation('archive')
      const ids = targets.map(pack => pack.id)
      const result = ids.length === 1 ? { archived_ids: [(await arcadeApi.archive(ids[0])).id] } : await arcadeApi.archiveMany(ids)
      const archived = new Set(result.archived_ids)
      setPacks(current => current.map(pack => archived.has(pack.id) ? { ...pack, status: 'archived' } : pack))
      setSelected(current => new Set([...current].filter(id => !archived.has(id))))
      setNotice(`${archived.size} paket berhasil diarsipkan. Lihat kembali melalui filter Arsip.`)
    } catch { setError('Paket belum dapat diarsipkan. Pilihanmu tetap tersimpan; coba lagi atau muat ulang daftar.') }
    finally { setOperation(null) }
  }
  const reload = () => { setSelected(new Set()); setLoaded(false); setNotice(''); setAttempt(value => value + 1) }
  return <section className="al-account-library" aria-label="Paket Arcade di akun">
    <div className="al-library-filters">
      <label><span className="studio-sr-only">Cari nama paket atau mata pelajaran</span><input type="search" value={search} disabled={busy || !loaded} onChange={event => { setSearch(event.target.value); setSelected(new Set()) }} placeholder="Cari paket atau pelajaran…" /></label>
      <label><span id="al-status-label" className="studio-sr-only">Status paket</span><select aria-labelledby="al-status-label" value={status} disabled={busy || !loaded} onChange={event => { setStatus(event.target.value); setSelected(new Set()) }}><option value="active">Belum diarsipkan</option><option value="all">Semua paket</option><option value="published">Terbit</option><option value="locked">Dikunci</option><option value="draft">Draf</option><option value="archived">Arsip</option></select></label>
      <label><span id="al-kind-label" className="studio-sr-only">Jenis paket</span><select aria-labelledby="al-kind-label" value={kind} disabled={busy || !loaded} onChange={event => { setKind(event.target.value as PackKind); setSelected(new Set()) }}><option value="all">Semua jenis</option><option value="arcade">Arcade biasa</option><option value="assessment">Asesmen</option><option value="remedial">Remedial mandiri</option></select></label>
      <button type="button" className="studio-button al-reload" aria-label="Muat ulang paket akun" title="Muat ulang paket akun" disabled={busy || !loaded} onClick={reload}><Icon name="refresh" /></button>
    </div>
    {!loaded && <p role="status">Memuat paket akun…</p>}{error && <p className="studio-error" role="alert">{error}</p>}
    {notice && <p className="studio-notice" role="status">{notice}</p>}
    {loaded && !error && !packs.length && <p>Belum ada paket di akun. Buka draf atau contoh, lalu pilih “Simpan ke akun”.</p>}
    {loaded && packs.length > 0 && <><div className="al-bulk-bar"><label className="al-select-all"><input ref={selectAll} type="checkbox" aria-label="Pilih semua paket yang ditampilkan" checked={selectable.length > 0 && selectedCount === selectable.length} disabled={busy || selectable.length === 0} onChange={event => setSelected(new Set(event.target.checked ? selectable.map(pack => pack.id) : []))} /><span>Pilih semua <small>({selectable.length})</small></span></label><strong>{selectedCount} dipilih</strong>{selectedCount > 0 && <button className="studio-button" disabled={busy} onClick={() => setSelected(new Set())}>Batal pilih</button>}<button className="studio-button al-archive-selected" disabled={busy || selectedCount === 0} onClick={() => { void archive(selectable.filter(pack => selected.has(pack.id))) }}>Arsipkan yang dipilih{selectedCount > 0 ? ` (${selectedCount})` : ''}</button></div>{operation === 'archive' && <p role="status">Mengarsipkan paket…</p>}{packs.length === 100 && <p className="al-library-note">Menampilkan hingga 100 paket terbaru di akun.</p>}</>}
    <ul className="al-card-grid" aria-label="Daftar paket akun">{filtered.map(pack => {
      if (pack.status === 'archived') return <ArcadeLibraryCard key={pack.id}
        id={pack.id} title={pack.title} count={pack.questions_count} subject={pack.subject} cover={pack.cover}
        status="archived" badge={`${PACK_KIND_LABELS[packKind(pack)]} · Arsip`} editLabel="Edit paket akun" disabled={busy || !loaded}
        menu={<>
          {pack.published_version !== null && <a href={arcadeReportPath(pack.id)}>Laporan &amp; riwayat siswa</a>}
          <StudioArchiveActions title={pack.title} archived deleteMessage="beserta soal, riwayat putaran, dan hasil siswa akan dihapus permanen."
            onArchive={() => arcadeApi.restore(pack.id)} onDelete={() => arcadeApi.deletePack(pack.id)} onChanged={reload} />
        </>} />
      const baseBadge = PACK_KIND_LABELS[packKind(pack)] + ' · ' + (pack.status === 'published' ? 'Terbit · v' + pack.published_version : 'Draf akun')
      const limitLabel = pack.attempt_limit != null ? ` · Maks ${pack.attempt_limit}×` : ''
      const scheduleLabel = pack.schedule_status === 'scheduled' ? ' · Terjadwal' : pack.schedule_status === 'closed' ? ' · Tutup' : pack.schedule_status === 'open' ? ' · Jadwal aktif' : ''
      const lockLabel = pack.is_locked ? ' · Dikunci' : pack.visibility === 'private' ? ' · Pribadi' : ''
      const quickAction = pack.status === 'published' ? (
        <button
          type="button"
          className={'al-card-quick-action' + (pack.is_locked ? ' is-locked' : '')}
          disabled={busy}
          aria-pressed={!!pack.is_locked}
          aria-label={(pack.is_locked ? 'Buka akses ' : 'Kunci akses ') + pack.title}
          title={pack.is_locked ? 'Sedang dikunci — klik untuk buka akses' : 'Terbuka — klik untuk kunci akses'}
          onClick={() => { void toggleLock(pack) }}
        >
          <Icon name={pack.is_locked ? 'lock' : 'unlock'} />
        </button>
      ) : undefined
      const coverAction = pack.status === 'published' && <ArcadeShareButton pack={pack} className="al-card-quick-action al-card-share" disabled={busy || !loaded} />
      return <ArcadeLibraryCard key={pack.id} id={pack.id} title={pack.title} count={pack.questions_count} subject={pack.subject} cover={pack.cover} status={pack.status} locked={!!pack.is_locked} badge={baseBadge + limitLabel + scheduleLabel + lockLabel} editLabel="Edit paket akun" selected={selected.has(pack.id)} disabled={busy || !loaded} onOpen={() => onOpen('cloud:' + pack.id)} coverAction={coverAction} quickAction={quickAction} selection={<label><input type="checkbox" aria-label={'Pilih paket ' + pack.title} checked={selected.has(pack.id)} disabled={busy || !loaded} onChange={event => setSelected(current => { const next = new Set(current); if (event.target.checked) next.add(pack.id); else next.delete(pack.id); return next })} /></label>} menu={<>{pack.status === 'published' && <button type="button" disabled={busy} onClick={() => { void toggleLock(pack) }}>{pack.is_locked ? 'Buka akses tantangan' : 'Kunci akses tantangan'}</button>}{pack.published_version !== null && <a href={arcadeReportPath(pack.id)}>Laporan &amp; riwayat siswa</a>}<button type="button" disabled={busy} onClick={() => setAccessPack(pack)}>Jadwal, kuota &amp; umum</button>{pack.status === 'published' && <a href={arcadeChallengePath(pack.id, pack.short_code)}>Buka tantangan &amp; peringkat</a>}<button type="button" disabled={busy} onClick={() => { void archive([pack]) }}>Arsipkan</button></>} />
    })}</ul>
    {loaded && packs.length > 0 && filtered.length === 0 && <p className="studio-notice">Tidak ada paket yang cocok. Coba nama, status, atau jenis paket lain.</p>}
    <ArcadePackAccessDialog
      pack={accessPack}
      onClose={() => setAccessPack(null)}
      onSaved={(updated) => {
        setPacks(current => current.map(item => item.id === updated.id ? { ...item, ...updated } : item))
        setAccessPack(null)
        setNotice(`Pengaturan akses “${updated.title}” diperbarui.`)
      }}
      onDuplicated={(copy) => {
        setPacks(current => [copy, ...current])
        setAccessPack(null)
        setNotice(`Salinan “${copy.title}” dibuat sebagai draf baru. Klik Edit paket akun untuk menerbitkannya.`)
      }}
    />
  </section>
}
