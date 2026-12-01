import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PLAY_API_BASE_URL, PlayApiClient, type AccountMergePreview } from '../services/play-api'

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } })
}

const preview: AccountMergePreview = {
  target: { id: 'target-public-id', name: 'Zakir UtiClass', email: 'target@example.test', class_name: '9A' },
  source: { id: 'source-public-id', name: 'ZAKIR', email: 'source@example.test', providers: ['utiverse', 'google'] },
  counts: [{ key: 'arcade_runs', label: 'Riwayat Arcade', count: 3 }],
  conflicts: [],
}

describe('account merge client', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.stubGlobal('document', { cookie: 'XSRF-TOKEN=test-csrf' })
  })

  it('loads the merge preview for the pending session without requiring CSRF', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: preview }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(client.mergePreview()).resolves.toEqual(preview)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(`${PLAY_API_BASE_URL}/api/v1/auth/merge`, expect.objectContaining({
      credentials: 'include', headers: expect.objectContaining({ Accept: 'application/json' }),
    }))
  })

  it('confirms the merge with CSRF and discards the cached session', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({ data: { merged: true } }))
      .mockResolvedValueOnce(jsonResponse({ data: { id: 'target-public-id' } }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(client.mergeConfirm()).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${PLAY_API_BASE_URL}/api/v1/auth/merge`, expect.objectContaining({
      method: 'POST', credentials: 'include', headers: expect.objectContaining({ 'X-XSRF-TOKEN': 'test-csrf' }),
    }))

    await client.session()
    expect(fetchMock).toHaveBeenNthCalledWith(3, `${PLAY_API_BASE_URL}/api/v1/auth/session`, expect.objectContaining({ credentials: 'include' }))
  })

  it('cancels a pending merge with DELETE', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({ data: { cancelled: true } }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(client.mergeCancel()).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${PLAY_API_BASE_URL}/api/v1/auth/merge`, expect.objectContaining({
      method: 'DELETE', credentials: 'include',
    }))
  })
})
