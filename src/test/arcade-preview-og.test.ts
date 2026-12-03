import { afterEach, describe, expect, it, vi } from 'vitest'
import previewHandler from '../../api/arcade-preview'

describe('api/arcade-preview WhatsApp & Open Graph handler', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('renders escaped Open Graph metadata for a published pack with uploaded cover', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: {
        id: '01JPACK1234567890ABCDEFGHJK',
        short_code: 'k7m9x2p',
        title: 'English <ASAS> "IX"',
        description: 'Latihan soal & kuis campuran.',
        subject: 'Bahasa Inggris',
        questions_count: 25,
        flow: { mode: 'sprint' },
        cover: { preset: 'cards', image: 'https://api-utiplay.utiverse.app/storage/arcade/covers/1/abc.webp' },
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)

    const response = await previewHandler.fetch(new Request('https://play.utiverse.app/api/arcade-preview?code=k7m9x2p'))
    const html = await response.text()

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('text/html')
    expect(html).toContain('<meta property="og:title" content="English &lt;ASAS&gt; &quot;IX&quot; — UtiPlay Arcade" />')
    expect(html).toContain('<meta property="og:description" content="Bahasa Inggris · 25 soal · Sprint — Latihan soal &amp; kuis campuran." />')
    expect(html).toContain('<meta property="og:image" content="https://api-utiplay.utiverse.app/storage/arcade/covers/1/abc.webp" />')
    expect(html).toContain('<meta property="og:url" content="https://play.utiverse.app/a/k7m9x2p" />')
  })

  it('falls back to brand PNG image when pack has no uploaded cover', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      data: {
        id: '01JPACK1234567890ABCDEFGHJK',
        short_code: 'k7m9x2p',
        title: 'Matematika Cepat',
        subject: 'Matematika',
        questions_count: 10,
        cover: { preset: 'rocket' },
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))

    const response = await previewHandler.fetch(new Request('https://play.utiverse.app/api/arcade-preview?code=k7m9x2p'))
    const html = await response.text()

    expect(html).toContain('<meta property="og:image" content="https://play.utiverse.app/assets/brand/pwa-512.png" />')
    expect(html).toContain('Matematika · 10 soal · Latihan di UtiPlay Arcade.')
  })

  it('returns generic metadata on 404/private packs and avoids upstream requests on invalid codes', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'Not found' }), { status: 404 }))
    vi.stubGlobal('fetch', fetchMock)

    const notFoundResponse = await previewHandler.fetch(new Request('https://play.utiverse.app/api/arcade-preview?code=missing1'))
    const notFoundHtml = await notFoundResponse.text()
    expect(notFoundResponse.status).toBe(200)
    expect(notFoundHtml).toContain('<meta property="og:title" content="UtiPlay — Learning Arcade untuk Kelas" />')

    fetchMock.mockClear()
    const invalidResponse = await previewHandler.fetch(new Request('https://play.utiverse.app/api/arcade-preview?code=../secret'))
    expect(invalidResponse.status).toBe(200)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
