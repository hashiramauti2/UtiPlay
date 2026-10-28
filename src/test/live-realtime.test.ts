import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { connectLiveRealtime, liveRefreshInterval, type LiveRealtimeCredentials } from '../services/live-realtime'

const sockets = vi.hoisted(() => [] as { channels: { topic: string; options: unknown; receive?: (value: { payload: { sequence: unknown } }) => void; status?: (value: string) => void }[]; removeAllChannels: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>; setAuth: ReturnType<typeof vi.fn> }[])
vi.mock('@supabase/realtime-js', () => ({
  RealtimeClient: class {
    channels: typeof sockets[number]['channels'] = []
    removeAllChannels = vi.fn(async () => [])
    disconnect = vi.fn()
    setAuth = vi.fn(async () => {})
    constructor() { sockets.push(this) }
    channel(topic: string, options: unknown) {
      const value: typeof this.channels[number] = { topic, options }
      this.channels.push(value)
      const channel = {
        on: (_kind: string, _filter: unknown, receive: typeof value.receive) => { value.receive = receive; return channel },
        subscribe: (status: typeof value.status) => { value.status = status; return channel },
      }
      return channel
    }
  },
}))

function credentials(): LiveRealtimeCredentials {
  return { enabled: true, provider: 'supabase', url: 'https://test.supabase.co', publishable_key: 'sb_publishable_test', token: 'room-token', expires_at: Date.now() + 300000, topics: ['utiplay:tournament:one', 'utiplay:tournament:one:host'] }
}

describe('private room transport', () => {
  beforeEach(() => { vi.useFakeTimers(); sockets.length = 0 })
  afterEach(() => { vi.useRealTimers() })

  it('does not create a socket when the API has disabled realtime', async () => {
    const status = vi.fn()
    const stop = connectLiveRealtime(async () => ({ enabled: false }), vi.fn(), status)
    await vi.advanceTimersByTimeAsync(0)
    expect(sockets).toHaveLength(0)
    expect(status).toHaveBeenLastCalledWith(false)
    stop()
  })

  it('requires every private subscription and rejects invalid or late messages', async () => {
    const changed = vi.fn(), status = vi.fn()
    const stop = connectLiveRealtime(async () => credentials(), changed, status)
    await vi.advanceTimersByTimeAsync(0)
    const socket = sockets[0]
    expect(socket.channels.map(channel => channel.options)).toEqual([
      { config: { private: true, broadcast: { self: false } } },
      { config: { private: true, broadcast: { self: false } } },
    ])
    socket.channels[0].status?.('SUBSCRIBED')
    expect(status).toHaveBeenLastCalledWith(false)
    socket.channels[1].status?.('SUBSCRIBED')
    expect(status).toHaveBeenLastCalledWith(true)
    for (const sequence of ['5', -1, NaN, 2.5, 5]) socket.channels[0].receive?.({ payload: { sequence } })
    expect(changed.mock.calls).toEqual([[5]])
    socket.channels[1].status?.('CHANNEL_ERROR')
    expect(status).toHaveBeenLastCalledWith(false)
    stop()
    socket.channels[0].receive?.({ payload: { sequence: 6 } })
    expect(changed).toHaveBeenCalledTimes(1)
    expect(socket.disconnect).toHaveBeenCalled()
  })

  it('renews room authorization before expiry and disposes the old connection', async () => {
    const load = vi.fn(async () => credentials())
    const stop = connectLiveRealtime(load, vi.fn(), vi.fn())
    await vi.advanceTimersByTimeAsync(269999)
    expect(load).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(load).toHaveBeenCalledTimes(2)
    expect(sockets[0].disconnect).toHaveBeenCalled()
    expect(sockets).toHaveLength(2)
    stop()
    await vi.advanceTimersByTimeAsync(600000)
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('retries unavailable authorization slowly and ignores a response after leaving the room', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(credentials())
    const stop = connectLiveRealtime(load, vi.fn(), vi.fn())
    await vi.advanceTimersByTimeAsync(29999)
    expect(load).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(sockets).toHaveLength(1)
    stop()
    let resolve: (value: LiveRealtimeCredentials) => void = () => {}
    const delayed = new Promise<LiveRealtimeCredentials>(done => { resolve = done })
    const leave = connectLiveRealtime(() => delayed, vi.fn(), vi.fn())
    leave()
    resolve(credentials())
    await vi.advanceTimersByTimeAsync(0)
    expect(sockets).toHaveLength(1)
  })

  it('reduces participant snapshot traffic while keeping fast fallback and bounded error retries', () => {
    expect(liveRefreshInterval(true, false, false, false, 0)).toBe(15000)
    expect(liveRefreshInterval(true, true, false, false, 0)).toBe(3000)
    expect(liveRefreshInterval(false, false, false, false, 0)).toBe(2000)
    expect(liveRefreshInterval(false, true, false, false, 0)).toBe(1000)
    expect(liveRefreshInterval(true, false, false, false, 6)).toBe(10000)
  })
})
