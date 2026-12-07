export type LiveConnectionState = 'online' | 'idle' | 'disconnected' | 'unknown'

export const CONNECTION_LABEL: Record<LiveConnectionState, string> = {
  online: 'Terhubung',
  idle: 'Lambat',
  disconnected: 'Terputus',
  unknown: 'Belum ada data',
}

export const EVENT_LABEL: Record<string, string> = {
  snapshot_failed: 'Polling gagal',
  snapshot_recovered: 'Polling pulih',
  browser_offline: 'Browser offline',
  browser_online: 'Browser online',
  page_hidden: 'Tab disembunyikan',
  page_visible: 'Tab kembali aktif',
  slow_snapshot: 'Server lambat',
  server_disconnect: 'Diputus server',
  joined: 'Bergabung',
  rejoined: 'Bergabung kembali',
  left: 'Meninggalkan sesi',
}

export function idleLabel(ms: number): string {
  if (ms < 2_000) return 'baru saja'
  if (ms < 60_000) return Math.round(ms / 1000) + ' detik lalu'
  if (ms < 3_600_000) return Math.round(ms / 60_000) + ' menit lalu'
  return Math.round(ms / 3_600_000) + ' jam lalu'
}

export function eventLabel(event: string): string {
  return EVENT_LABEL[event] ?? event
}
