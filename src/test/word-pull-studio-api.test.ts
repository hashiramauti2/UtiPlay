import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayApiClient, PlayApiError, PLAY_API_BASE_URL } from '../services/play-api'

const API = `${PLAY_API_BASE_URL}/api/v1`

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } })
}

function listPayload() {
  return {
    data: [{
      public_id: 'pk_1',
      slug: 'kosakata-kelas-i',
      name: 'Kosakata Kelas I',
      status: 'draft',
      source: 'teacher',
      can_edit: true,
      can_delete: true,
      prompts_count: 3,
      active_prompt_count: 3,
      visual_ready_count: 3,
      readiness: { ready: false, active_prompt_count: 3, visual_ready_count: 3, issues: ['Paket membutuhkan minimal 10 prompt aktif.'] },
    }],
    summary: { total: 1, draft: 1, published: 0, archived: 0 },
    filters: { status: '', search: '' },
    meta: { current_page: 1, last_page: 1, per_page: 12, total: 1 },
  }
}

describe('Word Pull Studio API client', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.stubGlobal('document', { cookie: 'XSRF-TOKEN=csrf-test-value' })
  })

  it('lists packs with status and search filters', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(listPayload()))
    vi.stubGlobal('fetch', fetchMock)

    const result = await client.wordPullPacks({ status: 'draft', search: 'apel' })

    expect(fetchMock).toHaveBeenCalledWith(
      `${API}/utiplay/word-pull/packs?status=draft&search=apel`,
      expect.objectContaining({ credentials: 'include', cache: 'no-store' }),
    )
    expect(result.summary).toEqual({ total: 1, draft: 1, published: 0, archived: 0 })
    expect(result.data[0]?.readiness.issues[0]).toBe('Paket membutuhkan minimal 10 prompt aktif.')
  })

  it('omits the query string when no filter is active', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(listPayload()))
    vi.stubGlobal('fetch', fetchMock)

    await client.wordPullPacks({ status: 'all' })

    expect(fetchMock).toHaveBeenCalledWith(`${API}/utiplay/word-pull/packs`, expect.anything())
  })

  it('bootstraps CSRF before creating a pack and unwraps the resource', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({
        data: { public_id: 'pk_9', slug: 'kosakata-baru', name: 'Kosakata Baru', status: 'draft' },
      }, 201))
    vi.stubGlobal('fetch', fetchMock)

    const pack = await client.createWordPullPack({ name: 'Kosakata Baru', description: null })

    expect(pack.public_id).toBe('pk_9')
    expect(fetchMock).toHaveBeenNthCalledWith(1, `${PLAY_API_BASE_URL}/sanctum/csrf-cookie`, expect.objectContaining({
      credentials: 'include',
    }))
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${API}/utiplay/word-pull/packs`, expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ name: 'Kosakata Baru', description: null }),
      headers: expect.objectContaining({ 'X-XSRF-TOKEN': 'csrf-test-value' }),
    }))
  })

  it('runs publish, archive and restore against the lifecycle routes', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValue(new Response(null, { status: 204 }))
      .mockResolvedValue(jsonResponse({ data: { public_id: 'pk_1', status: 'published' } }))
    vi.stubGlobal('fetch', fetchMock)

    const published = await client.wordPullLifecycle('pk_1', 'publish')

    expect(published.status).toBe('published')
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${API}/utiplay/word-pull/packs/pk_1/publish`,
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('sends prompt uploads as multipart form data without a JSON content type', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({ data: { public_id: 'pt_1', asset_source: 'upload' } }, 201))
    vi.stubGlobal('fetch', fetchMock)

    const file = new File(['raw-bytes'], 'pohon.png', { type: 'image/png' })
    const prompt = await client.createWordPullPrompt('pk_1', {
      asset_source: 'upload',
      alt_text: 'Gambar pohon',
      canonical_answer: 'pohon',
      accepted_aliases: ['pohon besar', ''],
      upload: file,
    })

    expect(prompt.asset_source).toBe('upload')

    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit & { headers: Record<string, string> }]
    expect(init.method).toBe('POST')
    expect(init.headers['X-XSRF-TOKEN']).toBe('csrf-test-value')
    expect(init.headers['Content-Type']).toBeUndefined()

    const body = init.body as FormData
    expect(body).toBeInstanceOf(FormData)
    expect(body.get('asset_source')).toBe('upload')
    expect(body.get('alt_text')).toBe('Gambar pohon')
    expect(body.getAll('accepted_aliases[]')).toEqual(['pohon besar'])
    expect(body.get('upload')).toBeInstanceOf(File)
  })

  it('keeps preset prompts on the JSON channel with normalized alias lists', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({ data: { public_id: 'pt_2', asset_source: 'builtin' } }, 201))
    vi.stubGlobal('fetch', fetchMock)

    await client.createWordPullPrompt('pk_1', {
      asset_source: 'builtin',
      preset_key: 'wp-001',
      alt_text: 'Apel merah',
      canonical_answer: 'apel',
      accepted_aliases: ['Apel', 'apel merah', ''],
    })

    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit]
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' })
    expect(JSON.parse(String(init.body))).toEqual({
      asset_source: 'builtin',
      alt_text: 'Apel merah',
      canonical_answer: 'apel',
      accepted_aliases: ['Apel', 'apel merah'],
      difficulty: 1,
      is_active: true,
      preset_key: 'wp-001',
    })
  })

  it('reorders prompts with the exact public id list', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({ data: [{ public_id: 'pt_2' }, { public_id: 'pt_1' }] }))
    vi.stubGlobal('fetch', fetchMock)

    const ordered = await client.reorderWordPullPrompts('pk_1', ['pt_2', 'pt_1'])

    expect(ordered.map((item) => item.public_id)).toEqual(['pt_2', 'pt_1'])
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${API}/utiplay/word-pull/packs/pk_1/prompts/reorder`,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ prompt_ids: ['pt_2', 'pt_1'] }),
      }),
    )
  })

  it('deletes a pack and accepts the 204 answer', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await client.deleteWordPullPack('pk_1')

    expect(fetchMock).toHaveBeenLastCalledWith(`${API}/utiplay/word-pull/packs/pk_1`, expect.objectContaining({
      method: 'DELETE',
    }))
  })

  it('surfaces the readiness validation details as a typed failure', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({
        error: {
          code: 'validation_failed',
          message: 'The given data was invalid.',
          details: { pack: ['Paket membutuhkan minimal 10 prompt aktif.'] },
        },
      }, 422))
    vi.stubGlobal('fetch', fetchMock)

    const failure = await client.wordPullLifecycle('pk_1', 'publish').catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(PlayApiError)
    expect((failure as PlayApiError).status).toBe(422)
    expect((failure as PlayApiError).details?.pack?.[0]).toBe('Paket membutuhkan minimal 10 prompt aktif.')
  })
})
