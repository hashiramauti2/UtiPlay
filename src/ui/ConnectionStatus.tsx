type Status = 'idle' | 'loading' | 'guest' | 'unjoined' | 'ready' | 'reconnecting' | 'error'

const LABEL: Record<Status, string> = {
  idle: 'Belum ada sesi', loading: 'Memeriksa koneksi…', guest: 'Perlu masuk',
  unjoined: 'Pilih tim', ready: 'Tersambung', reconnecting: 'Menyambungkan…', error: 'Koneksi bermasalah',
}

export function ConnectionStatus({ status, active }: { status: Status; active: boolean }) {
  const actual = status === 'ready' && !active ? 'idle' : status
  const tone = actual === 'error' ? 'is-error' : actual === 'reconnecting' ? 'warning' : actual === 'ready' ? '' : 'is-idle'
  return <span className={`connection-chip ${tone}`} role="status"><i aria-hidden="true" />{LABEL[actual]}</span>
}
