import type { Page } from '@playwright/test'
import { gameVisibilityFixture } from './game-visibility'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
export const teacherName = 'Guru UtiPlay dengan Nama Lengkap yang Sangat Panjang'
const session = {
  id: 'ui-teacher', name: teacherName, email: 'teacher@example.test', status: 'active',
  capabilities: { studio: true },
  identities: [{ provider: 'uticlass', issuer: 'https://class.example.test', subject: 'ui-teacher', email: 'teacher@example.test' }],
  memberships: [{ organization: { id: 'school', name: 'Sekolah Uji', slug: 'sekolah-uji', type: 'school' }, role: 'teacher', status: 'active' }],
}
const pickPack = {
  id: 'pick-pack', slug: 'paket-kelas', name: 'Paket Kelas', description: 'Materi untuk kelas VIII.',
  subject: 'Bahasa Inggris', grade_level: 'VIII', language: 'id', status: 'draft', visibility: 'private',
  owner: { id: session.id, name: teacherName }, organization: null, questions_count: 0,
  active_questions_count: 0, is_owner: true, can_edit: true, can_publish: true,
  published_at: null, archived_at: null, updated_at: null, questions: [],
}
const wordPack = {
  public_id: 'word-pack', slug: 'kosakata-kelas', name: 'Kosakata Kelas', description: '', status: 'draft',
  is_active: true, source: 'teacher', is_owner: true, can_edit: true, can_delete: true, prompts_count: 0,
  active_prompt_count: 0, visual_ready_count: 0, readiness: { ready: false, active_prompt_count: 0, visual_ready_count: 0, issues: ['Tambahkan soal.'] },
  published_at: null, archived_at: null, updated_at: null, prompts: [],
}

export async function mockUi(page: Page, mode: 'teacher' | 'guest' | 'offline' = 'teacher') {
  const requests: string[] = []
  await page.route(`${API}/**`, async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    requests.push(`${request.method()} ${path}`)
    if (mode === 'offline') { await route.abort('connectionrefused'); return }
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: {
        'Access-Control-Allow-Origin': request.headers().origin || 'http://127.0.0.1:5174', 'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'X-XSRF-TOKEN, X-Requested-With, Accept, Content-Type, X-Assessment-Session',
      } }); return
    }
    if (path === '/sanctum/csrf-cookie') { await route.fulfill({ status: 204 }); return }
    if (path === '/api/v1/auth/session') { await route.fulfill({ status: mode === 'guest' ? 401 : 200, json: { data: session } }); return }
    if (path === '/api/v1/utiplay/game-visibility') { await route.fulfill({ json: { data: gameVisibilityFixture() } }); return }
    if (path === '/api/v1/auth/providers') { await route.fulfill({ json: { data: { google: true, uticlass: true } } }); return }
    if (path.endsWith('/my-packs') || path.endsWith('/library')) { await route.fulfill({ json: { data: [pickPack] } }); return }
    if (path === '/api/v1/utiplay/pick-a-side/packs/pick-pack') {
      await route.fulfill({ json: { data: request.method() === 'PUT' ? { ...pickPack, ...request.postDataJSON() } : pickPack } }); return
    }
    if (path === '/api/v1/utiplay/word-pull/presets') { await route.fulfill({ json: { data: [] } }); return }
    if (path === '/api/v1/utiplay/word-search/packs') { await route.fulfill({ json: { data: [], meta: { current_page: 1, last_page: 1, total: 0 } } }); return }
    if (path === '/api/v1/utiplay/word-pull/packs/word-pack') { await route.fulfill({ json: { data: wordPack } }); return }
    if (path === '/api/v1/utiplay/word-pull/packs') {
      await route.fulfill({ json: { data: [wordPack], summary: { total: 1, draft: 1, published: 0, archived: 0 }, filters: { status: 'all', search: '' }, meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 } } }); return
    }
    await route.fulfill({ status: 404, json: {} })
  })
  return requests
}
