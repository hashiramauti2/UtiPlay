import { useState } from 'react'
import type { PlaySession } from '../services/play-api'
import { Icon } from '../ui/Icon'

const ROLE_LABEL: Record<string, string> = { admin: 'Admin', teacher: 'Guru', creator: 'Kreator', student: 'Siswa', member: 'Member' }

export function StudioSettings({ session, compact, onCompactChange }: {
  session: PlaySession
  compact: boolean
  onCompactChange: (compact: boolean) => void
}) {
  const [notice, setNotice] = useState('')
  const saveDensity = (value: boolean) => {
    onCompactChange(value)
    try { localStorage.setItem(`utiplay.studio.compact.${session.id}`, String(value)); setNotice('Pilihan tampilan tersimpan di browser ini.') }
    catch { setNotice('Tampilan diterapkan. Browser ini belum bisa menyimpan pilihanmu.') }
  }
  return <div className="studio-settings-grid">
    <section className="studio-settings-card" aria-labelledby="studio-display-title"><span className="studio-settings-icon"><Icon name="settings" /></span><h2 id="studio-display-title">Tampilan ruang kerja</h2><p>Pilih jarak antarbagian pada daftar dan editor paket.</p><fieldset className="studio-density"><legend>Kepadatan tampilan</legend><label className={!compact ? 'is-selected' : ''}><input type="radio" name="studio-density" value="comfortable" checked={!compact} onChange={() => saveDensity(false)} /><span><strong>Nyaman</strong><small>Lebih lega untuk membaca dan mengedit.</small></span></label><label className={compact ? 'is-selected' : ''}><input type="radio" name="studio-density" value="compact" checked={compact} onChange={() => saveDensity(true)} /><span><strong>Ringkas</strong><small>Lebih banyak isi dalam satu layar.</small></span></label></fieldset><p className="studio-settings-note" role="status">{notice || 'Pilihan berlaku untuk akunmu di browser ini.'}</p></section>
    <section className="studio-settings-card" aria-labelledby="studio-profile-title"><span className="studio-settings-icon"><Icon name="user" /></span><h2 id="studio-profile-title">Akun & akses</h2><p>Akun yang terhubung dengan ruang kerjamu.</p><dl className="studio-account-details"><div><dt>Nama</dt><dd>{session.name}</dd></div>{session.email && <div><dt>Email</dt><dd>{session.email}</dd></div>}<div><dt>Metode masuk</dt><dd>{[...new Set(session.identities.map((identity) => identity.provider === 'uticlass' ? 'UtiClass' : identity.provider === 'google' ? 'Google' : identity.provider))].join(', ') || 'Akun UtiPlay'}</dd></div></dl><p className="studio-settings-note"><Icon name="shield" />Hak kelola paket mengikuti akses akunmu.</p></section>
    <section className="studio-settings-card studio-settings-organizations" aria-labelledby="studio-organizations-title"><span className="studio-settings-icon"><Icon name="users" /></span><h2 id="studio-organizations-title">Organisasi terhubung</h2><p>Keanggotaan aktif untuk aktivitasmu di UtiPlay.</p><ul>{session.memberships.filter((membership) => membership.status === 'active').map((membership) => <li key={`${membership.organization.id}-${membership.role}`}><span><strong>{membership.organization.name}</strong><small>{membership.organization.type === 'school' ? 'Sekolah' : 'Komunitas'}</small></span><span className="studio-status">{ROLE_LABEL[membership.role] || membership.role}</span></li>)}</ul>{!session.memberships.some((membership) => membership.status === 'active') && <p>Belum ada organisasi aktif.</p>}</section>
  </div>
}
