import { RealtimeClient } from '@supabase/realtime-js'

export type LiveRealtimeCredentials = { enabled: false } | {
  enabled: true; provider: 'supabase'; url: string; publishable_key: string
  token: string; expires_at: number; topics: string[]
}

export function connectLiveRealtime(
  load: () => Promise<LiveRealtimeCredentials>,
  changed: (sequence: number) => void,
  connection: (connected: boolean) => void,
): () => void {
  let alive = true, client: RealtimeClient | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const close = () => { if (client) { void client.removeAllChannels(); client.disconnect(); client = undefined } }
  const start = async () => {
    try {
      const credentials = await load()
      if (!alive) return
      if (!credentials.enabled) { connection(false); close(); return }
      close()
      connection(false)
      const active = new RealtimeClient(credentials.url + '/realtime/v1', {
        params: { apikey: credentials.publishable_key },
        accessToken: async () => credentials.token,
        heartbeatIntervalMs: 25000,
      })
      client = active
      await active.setAuth(credentials.token)
      if (!alive || client !== active) { active.disconnect(); return }
      const subscribed = new Set<string>()
      for (const topic of credentials.topics) {
        active.channel(topic, { config: { private: true, broadcast: { self: false } } })
          .on('broadcast', { event: 'changed' }, message => {
            const sequence: unknown = message.payload?.sequence
            if (alive && client === active && typeof sequence === 'number' && Number.isSafeInteger(sequence) && sequence >= 0) changed(sequence)
          })
          .subscribe(status => {
            if (!alive || client !== active) return
            if (status === 'SUBSCRIBED') subscribed.add(topic)
            else subscribed.delete(topic)
            connection(subscribed.size === credentials.topics.length)
          })
      }
      timer = setTimeout(() => { void start() }, Math.max(1000, credentials.expires_at - Date.now() - 30000))
    } catch {
      if (!alive) return
      connection(false)
      close()
      timer = setTimeout(() => { void start() }, 30000)
    }
  }
  void start()
  return () => { alive = false; clearTimeout(timer); close() }
}

export function liveRefreshInterval(realtime: boolean, controller: boolean, hidden: boolean, lobby: boolean, failures: number): number {
  if (failures) return Math.min(10000, 1000 * 2 ** (failures - 1))
  if (realtime) return controller && !hidden ? 3000 : 15000
  if (hidden) return 5000
  return lobby ? 2000 : controller ? 1000 : 2000
}
