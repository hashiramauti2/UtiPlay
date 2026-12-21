import { gameVisibilityFixture } from './fixtures/game-visibility'
import { mockUi } from './fixtures/studio'
import { expect, test, type Page } from '@playwright/test'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

function buildBankQuestions(count = 20) {
  return Array.from({ length: count }, (_, idx) => ({
    id: `q-${idx + 1}`,
    prompt: `Pertanyaan online ${idx + 1}?`,
    options: [`Opsi A ${idx + 1}`, `Opsi B ${idx + 1}`, `Opsi C ${idx + 1}`, `Opsi D ${idx + 1}`],
    answer: 0,
    seconds: 20,
    topic: idx % 2 === 0 ? 'Aljabar' : 'Geometri',
    difficulty: idx < 8 ? ('hard' as const) : ('medium' as const),
    image_id: idx === 0 ? '01ASSET0000000000000000000' : null,
    image_alt: idx === 0 ? 'Ilustrasi segitiga uji' : '',
    explanation: `Pembahasan singkat soal ${idx + 1}.`,
  }))
}

type MockTeamInput = { name: string; color_key?: string | null; members?: { id?: string | null; name: string }[] }
type MockTile = { id: number; number: number; round: number; opened: boolean; owner_team: number | null; thrown_to_team: number | null; kind: string | null; points_delta: number | null; prize_name?: string }
type MockHistoryItem = { seq: number; round: number; picker_team: number; answering_team: number; player_name: string | null; player_id: string | null; tile_id: number | null; tile_number: number | null; kind: string; was_bomb: boolean; points_delta: number; is_correct: boolean; timed_out: boolean; remaining_ms: number; question_id: string; prompt: string; options: string[]; chosen_index: number | null; answer: number; explanation: string; image_id: string | null; prize?: { name: string; awarded: boolean } }
type MockMatch = {
  id: string; title: string; class_name: string | null; classroom_id: string | null; source_type: string
  bank: { id: string; title: string; subject: string; version: number } | null
  status: string; phase: string; sequence: number; server_now: number; deadline_ms: number | null; remaining_ms: number | null
  round: number
  config: { team_count: number; tiles_per_team: number; rounds: number; risk: string; bombs_per_team: number; points_per_question: number; wrong_penalty: number; seconds_per_question: number; timing_mode: string; prefer_hard_bombs: boolean; topic_filter: string | null; prize_name?: string }
  stakes: { normal_correct: number; normal_miss: number; bomb_keep_correct: number; bomb_thrown_correct: number; bomb_miss: number }
  teams: (MockTeamInput & { index: number })[]; scores: number[]; throws_left: number[]; correct_time_ms: number[]; sd_correct_time_ms: number[]; sd_cycle_time_ms: number[]
  current_turn_index: number; active_tile_id: number | null; active_answering_team: number | null; active_was_bomb: boolean; active_bomb_thrown: boolean; active_player_name: string | null
  reserve_remaining: number; round2_bomb_count: number; sd_tied_teams: number[]; sd_cycle_queue: number[]; sd_cycle_cursor: number; tie_resolution: string | null
  bomb_difficulty: { requested_hard: number; hard_assigned: number; fallback_assigned: number }
  tiles: MockTile[]
  active_question: { id: string; prompt: string; options: string[]; seconds: number; topic: string; difficulty: string; image_id: string | null; image_alt: string; image_url: string | null } | null
  last_result: MockHistoryItem | null
  history: MockHistoryItem[]
  standings: { index: number; team: MockTeamInput & { index: number }; score: number; correct_time_ms: number; sd_time_ms: number; sd_cycle_time_ms: number; rank: number; wins_by: string }[]
  started_at: string | null; finished_at: string | null; created_at: string; updated_at: string; expires_at: string
}

async function setupMysteryBoardMock(
  page: Page,
  role: 'teacher' | 'member',
  options?: { delayBanksMs?: number; seedMatches?: MockMatch[] },
) {
  const session =
    role === 'teacher'
      ? {
          id: 'teacher-1',
          name: 'Guru Uji UtiClass',
          email: 'guru@sekolah.test',
          status: 'active',
          capabilities: { studio: true },
          identities: [{ provider: 'uticlass', issuer: 'https://class.test', subject: 't-1', email: 'guru@sekolah.test' }],
          memberships: [{ organization: { id: 'org-1', name: 'MTs Uji', slug: 'mts-uji', type: 'school' }, role: 'teacher', status: 'active' }],
        }
      : {
          id: 'member-1',
          name: 'Member Publik',
          email: 'member@utiverse.test',
          status: 'active',
          capabilities: { studio: false },
          identities: [{ provider: 'utiverse', issuer: 'https://id.utiverse.test', subject: 'm-1', email: 'member@utiverse.test' }],
          memberships: [{ organization: { id: 'pub', name: 'Utiverse', slug: 'utiverse', type: 'community' }, role: 'member', status: 'active' }],
        }

  const privateBank = {
    id: '01BANKPRIVAT00000000000001',
    title: 'Bank Privat Guru 8A',
    subject: 'Matematika',
    published_version: 2,
    visibility: 'private' as const,
    is_owner: role === 'teacher',
    total_questions: 20,
    pg_count: 20,
    difficulty_counts: { easy: 0, medium: 12, hard: 8 },
    topics: [
      { name: 'Aljabar', count: 10 },
      { name: 'Geometri', count: 10, difficulty_counts: { easy: 0, medium: 8, hard: 2 } },
    ],
  }

  const publicBank = {
    id: '01BANKPUBLIK00000000000002',
    title: 'Kuis Sains Terbuka',
    subject: 'IPA',
    published_version: 1,
    visibility: 'public' as const,
    is_owner: false,
    total_questions: 24,
    pg_count: 24,
    difficulty_counts: { easy: 6, medium: 10, hard: 8 },
    topics: [{ name: 'Fisika', count: 24 }],
  }

  const questions = buildBankQuestions(20)
  const matches = new Map<string, MockMatch>((options?.seedMatches ?? []).map((item) => [item.id, item]))
  let createdCount = matches.size

  await page.route(`${API}/**`, async (route) => {
    if (new URL(route.request().url()).pathname === '/api/v1/utiplay/game-visibility') {
      await route.fulfill({ json: { data: gameVisibilityFixture() } })
      return
    }
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname

    if (req.method() === 'OPTIONS') {
      await route.fulfill({ status: 204 })
      return
    }
    if (path === '/sanctum/csrf-cookie') {
      await route.fulfill({ status: 204 })
      return
    }
    if (path === '/api/v1/auth/session') {
      await route.fulfill({ status: 200, json: { data: session } })
      return
    }
    if (path === '/api/v1/utiplay/mystery-board/banks') {
      if (options?.delayBanksMs) {
        await new Promise((resolve) => setTimeout(resolve, options.delayBanksMs))
      }
      await route.fulfill({ json: { data: role === 'teacher' ? [privateBank, publicBank] : [publicBank] } })
      return
    }
    if (path === '/api/v1/utiplay/mystery-board/presets') {
      await route.fulfill({ json: { data: [] } })
      return
    }
    if (path === '/api/v1/utiplay/directory/classes') {
      if (role !== 'teacher') {
        await route.fulfill({ status: 403, json: { error: { code: 'forbidden', message: 'Forbidden' } } })
        return
      }
      await route.fulfill({
        json: {
          data: {
            configured: true,
            synced_at: '2026-11-28T10:00:00Z',
            revision: 7,
            classes: [
              { id: 'cls-8a', name: 'VIII A', level: '8', year_name: '2026/2027', students_count: 6 },
              { id: 'cls-8b', name: 'VIII B', level: '8', year_name: '2026/2027', students_count: 2 },
            ],
          },
        },
      })
      return
    }
    if (path === '/api/v1/utiplay/directory/classes/cls-8a/students') {
      await route.fulfill({
        json: {
          data: {
            classroom: { id: 'cls-8a', name: 'VIII A', level: '8', year_name: '2026/2027' },
            students: [
              { id: 'stu-1', name: 'Alya Putri', nis: '101', nisn: '001', gender: 'P' },
              { id: 'stu-2', name: 'Bagas Pratama', nis: '102', nisn: '002', gender: 'L' },
              { id: 'stu-3', name: 'Citra Lestari', nis: '103', nisn: '003', gender: 'P' },
              { id: 'stu-4', name: 'Dimas Wijaya', nis: '104', nisn: '004', gender: 'L' },
              { id: 'stu-5', name: 'Eka Nabila', nis: '105', nisn: '005', gender: 'P' },
              { id: 'stu-6', name: 'Fajar Nugroho', nis: '106', nisn: '006', gender: 'L' },
            ],
          },
        },
      })
      return
    }
    if (path === '/api/v1/utiplay/directory/classes/cls-8b/students') {
      await route.fulfill({
        json: {
          data: {
            classroom: { id: 'cls-8b', name: 'VIII B', level: '8', year_name: '2026/2027' },
            students: [
              { id: 'stu-b1', name: 'Gita Kelas 8B', nis: '201', nisn: '011', gender: 'P' },
              { id: 'stu-b2', name: 'Hadi Kelas 8B', nis: '202', nisn: '012', gender: 'L' },
            ],
          },
        },
      })
      return
    }
    if (path === '/api/v1/utiplay/mystery-board/matches' && req.method() === 'GET') {
      const rows = [...matches.values()].map((m) => ({
        id: m.id,
        title: m.title,
        class_name: m.class_name,
        source_type: m.source_type,
        bank: m.bank,
        status: m.status,
        phase: m.phase,
        round: m.round,
        rounds: m.config.rounds,
        risk: m.config.risk,
        sequence: m.sequence,
        team_count: m.teams.length,
        total_tiles: m.config.team_count * m.config.tiles_per_team * m.config.rounds,
        turns_played: m.history.length,
        winner_names: m.status === 'finished' ? [m.teams[0].name] : [],
        tie_resolution: m.tie_resolution,
        created_at: m.created_at,
        updated_at: m.updated_at,
        started_at: m.started_at,
        finished_at: m.finished_at,
      }))
      await route.fulfill({ json: { data: rows } })
      return
    }
    if (path === '/api/v1/utiplay/mystery-board/matches' && req.method() === 'POST') {
      createdCount++
      const body = req.postDataJSON()
      const id = `01MBMATCH0000000000000000${createdCount}`
      const bankMeta =
        body.source_type === 'bank'
          ? {
              id: body.bank_id,
              title: body.bank_id === privateBank.id ? privateBank.title : publicBank.title,
              subject: body.bank_id === privateBank.id ? privateBank.subject : publicBank.subject,
              version: 1,
            }
          : null

      const snap: MockMatch = {
        id,
        title: body.title,
        class_name: body.class_name,
        classroom_id: body.classroom_id,
        source_type: body.source_type,
        bank: bankMeta,
        status: 'ready',
        phase: 'setup',
        sequence: 1,
        server_now: Date.now(),
        deadline_ms: null,
        remaining_ms: null,
        round: 1,
        config: body.config,
        stakes: {
          normal_correct: body.config.points_per_question,
          normal_miss: -body.config.wrong_penalty,
          bomb_keep_correct: body.config.points_per_question + 50,
          bomb_thrown_correct: body.config.points_per_question,
          bomb_miss: -50,
        },
        teams: body.teams.map((t: MockTeamInput, idx: number) => ({ ...t, index: idx })),
        scores: body.teams.map(() => 0),
        throws_left: body.teams.map(() => 0),
        correct_time_ms: body.teams.map(() => 0),
        sd_correct_time_ms: body.teams.map(() => 0),
        sd_cycle_time_ms: body.teams.map(() => 0),
        current_turn_index: 0,
        active_tile_id: null,
        active_answering_team: null,
        active_was_bomb: false,
        active_bomb_thrown: false,
        active_player_name: null,
        reserve_remaining: 2,
        round2_bomb_count: 4,
        sd_tied_teams: [],
        sd_cycle_queue: [],
        sd_cycle_cursor: 0,
        tie_resolution: null,
        bomb_difficulty: { requested_hard: 7, hard_assigned: 7, fallback_assigned: 0 },
        tiles: [],
        active_question: null,
        last_result: null,
        history: [],
        standings: body.teams.map((t: MockTeamInput, idx: number) => ({
          index: idx,
          team: { ...t, index: idx },
          score: 0,
          correct_time_ms: 0,
          sd_time_ms: 0,
          sd_cycle_time_ms: 0,
          rank: 1,
          wins_by: 'score',
        })),
        started_at: null,
        finished_at: null,
        created_at: '2026-11-28T10:00:00Z',
        updated_at: '2026-11-28T10:00:00Z',
        expires_at: '2026-12-12T10:00:00Z',
      }
      matches.set(id, snap)
      await route.fulfill({ status: 201, json: { data: snap } })
      return
    }

    const matchCmdMatch = path.match(/^\/api\/v1\/utiplay\/mystery-board\/matches\/([^/]+)\/commands$/)
    if (matchCmdMatch && req.method() === 'POST') {
      const m = matches.get(matchCmdMatch[1])!
      const cmd = req.postDataJSON() as { action: string; tile_id?: number; choice?: number | null; timed_out?: boolean }
      m.sequence++
      if (cmd.action === 'start') {
        m.status = 'active'
        m.phase = 'pick'
        m.started_at = new Date().toISOString()
        const total = m.config.team_count * m.config.tiles_per_team
        m.tiles = Array.from({ length: total }, (_, idx) => ({
          id: idx + 1,
          number: idx + 1,
          round: 1,
          opened: false,
          owner_team: null,
          thrown_to_team: null,
          kind: null,
          points_delta: null,
        }))
      } else if (cmd.action === 'draw') {
        const q = questions[0]
        const tileId = cmd.tile_id ?? 1
        const prizeName = m.history.length === 0 ? m.config.prize_name : undefined
        m.active_tile_id = tileId
        m.active_answering_team = m.current_turn_index
        m.active_was_bomb = false
        m.active_bomb_thrown = false
        m.active_player_name = m.teams[m.current_turn_index]?.members?.[0]?.name ?? null
        m.tiles = m.tiles.map((t) => (t.id === tileId ? { ...t, opened: true, owner_team: m.current_turn_index, kind: 'normal', prize_name: prizeName } : t))
        m.phase = 'question'
        m.remaining_ms = q.seconds * 1000
        m.active_question = {
          id: q.id,
          prompt: q.prompt,
          options: q.options,
          seconds: q.seconds,
          topic: q.topic,
          difficulty: q.difficulty,
          image_id: q.image_id,
          image_alt: q.image_alt,
          image_url: q.image_id ? `/api/v1/utiplay/mystery-board/matches/${m.id}/media/${q.image_id}` : null,
        }
      } else if (cmd.action === 'answer') {
        const q = questions[0]
        const ok = !cmd.timed_out && cmd.choice === q.answer
        const delta = ok ? m.config.points_per_question : -m.config.wrong_penalty
        const rem = ok ? 18500 : 0
        const ansTeam = m.active_answering_team ?? 0
        const prizeName = m.tiles.find(t => t.id === m.active_tile_id)?.prize_name
        m.scores[ansTeam] += delta
        if (ok) m.correct_time_ms[ansTeam] += rem
        m.tiles = m.tiles.map((t) => (t.id === m.active_tile_id ? { ...t, points_delta: delta } : t))
        m.last_result = {
          ...(prizeName && { prize: { name: prizeName, awarded: ok } }),
          seq: m.history.length + 1,
          round: m.round,
          picker_team: m.current_turn_index,
          answering_team: ansTeam,
          player_name: m.active_player_name,
          player_id: null,
          tile_id: m.active_tile_id,
          tile_number: m.active_tile_id,
          kind: 'normal',
          was_bomb: false,
          points_delta: delta,
          is_correct: ok,
          timed_out: Boolean(cmd.timed_out),
          remaining_ms: rem,
          question_id: q.id,
          prompt: q.prompt,
          options: q.options,
          chosen_index: cmd.choice ?? null,
          answer: q.answer,
          explanation: q.explanation,
          image_id: q.image_id,
        }
        m.history.push(m.last_result)
        m.standings[ansTeam].score = m.scores[ansTeam]
        m.phase = 'result'
        m.remaining_ms = null
      } else if (cmd.action === 'next_round') {
        m.active_tile_id = null
        m.active_answering_team = null
        m.active_was_bomb = false
        m.active_bomb_thrown = false
        m.active_question = null
        m.current_turn_index = (m.current_turn_index + 1) % m.teams.length
        m.phase = 'pick'
      } else if (cmd.action === 'pause') {
        m.status = 'paused'
      } else if (cmd.action === 'resume') {
        m.status = 'active'
      } else if (cmd.action === 'finish_ceremony') {
        m.phase = 'finished'
      } else if (cmd.action === 'end') {
        m.status = 'finished'
        m.phase = 'finished'
        m.tie_resolution = 'incomplete'
        m.finished_at = new Date().toISOString()
      }
      await route.fulfill({ json: { data: m } })
      return
    }

    const dupMatch = path.match(/^\/api\/v1\/utiplay\/mystery-board\/matches\/([^/]+)\/duplicate$/)
    if (dupMatch && req.method() === 'POST') {
      const orig = matches.get(dupMatch[1])!
      createdCount++
      const copyId = `01MBMATCH0000000000000000${createdCount}`
      const copy = { ...structuredClone(orig), id: copyId, title: `${orig.title} (salinan)`, status: 'ready', phase: 'setup', sequence: 1 }
      matches.set(copyId, copy)
      await route.fulfill({ status: 201, json: { data: copy } })
      return
    }

    const repMatch = path.match(/^\/api\/v1\/utiplay\/mystery-board\/matches\/([^/]+)\/report$/)
    if (repMatch && req.method() === 'GET') {
      const m = matches.get(repMatch[1])!
      await route.fulfill({
        json: {
          data: {
            match: { id: m.id, title: m.title, class_name: m.class_name, source_type: m.source_type, status: m.status, tie_resolution: m.tie_resolution, bank: m.bank, started_at: m.started_at, finished_at: m.finished_at },
            summary: { total_turns: m.history.length, normal_turns: m.history.length, bomb_turns: 0, sd_turns: 0, correct_count: m.history.filter((h) => h.is_correct).length, accuracy_pct: 100 },
            standings: m.standings,
            students: m.history.map((h) => ({
              player_id: null,
              player_name: h.player_name ?? 'Perwakilan',
              team_index: h.answering_team,
              team_name: m.teams[h.answering_team].name,
              turns: 1,
              correct: h.is_correct ? 1 : 0,
              wrong: h.is_correct ? 0 : 1,
              timeout: 0,
              net_points: h.points_delta,
              total_correct_time_ms: h.remaining_ms,
            })),
            history: m.history,
          },
        },
      })
      return
    }

    const mediaMatch = path.match(/^\/api\/v1\/utiplay\/mystery-board\/matches\/([^/]+)\/media\/([^/]+)$/)
    if (mediaMatch && req.method() === 'GET') {
      await route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1X1 })
      return
    }

    const getMatch = path.match(/^\/api\/v1\/utiplay\/mystery-board\/matches\/([^/]+)$/)
    if (getMatch && req.method() === 'GET') {
      const m = matches.get(getMatch[1])
      await route.fulfill(m ? { json: { data: m } } : { status: 404, json: {} })
      return
    }

    await route.fulfill({ status: 404, json: {} })
  })
}

test('guru UtiClass memilih Bank Soal, menyusun kelompok bersih tanpa tercampur antar-kelas, bermain soal bergambar, dan membuka laporan', async ({ page }) => {
  await setupMysteryBoardMock(page, 'teacher')
  await page.goto('/?game=mystery-board')

  await expect(page.getByRole('heading', { name: 'Mystery Board', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '+ Buat Permainan', exact: true }).click()

  await page.getByLabel('Nama sesi permainan').fill('8B · Latihan Aljabar Online')
  await expect(page.getByLabel('Pilih Bank Soal (khusus Pilihan Ganda)')).toContainText('Bank Privat Guru 8A')

  const saveSession = page.getByRole('button', { name: 'Simpan Sesi' })
  await page.getByLabel('Filter topik (opsional)').selectOption('Aljabar')
  await expect(page.getByText('Stok Sulit per topik belum diketahui', { exact: false })).toBeVisible()
  await expect(saveSession).toBeDisabled()
  await page.getByLabel('Filter topik (opsional)').selectOption('')
  await page.getByRole('button', { name: 'Papan', exact: true }).click()
  await page.getByLabel('Bom/tim (Babak 1)').selectOption('2')
  await expect(page.getByText('12 petak bom · 8 soal Sulit tersedia. Jika kurang, bom memakai soal Sedang, lalu Mudah.')).toBeVisible()
  await expect(saveSession).toBeEnabled()
  await page.getByLabel('Bom/tim (Babak 1)').selectOption('1')

  const points = page.getByLabel('Poin dasar benar')
  await points.fill('600')
  await page.getByRole('button', { name: 'Tim', exact: true }).click()
  await saveSession.click()
  await expect(page.getByRole('alert')).toContainText('Poin dasar benar')
  await expect(points).toBeFocused()
  await points.fill('100')

  // Pilih kelas VIII A dulu lalu bagi acak siswa
  await page.getByRole('button', { name: 'Tim', exact: true }).click()
  await page.getByLabel('Anggota dari Direktori Sekolah (Utiverse)').selectOption('cls-8a')
  await expect(page.getByText('6 siswa · 6 belum berkelompok')).toBeVisible()
  await page.getByRole('button', { name: 'Bagi acak sisa siswa' }).click()
  await expect(page.getByText('Alya Putri')).toBeVisible()

  // P1 #3: Pindah ke VIII B -> anggota VIII A bersih dan label kelas ikut berubah ke VIII B!
  await page.getByLabel('Anggota dari Direktori Sekolah (Utiverse)').selectOption('cls-8b')
  await expect(page.getByText('Alya Putri')).toHaveCount(0)
  await expect(page.getByLabel('Keterangan kelas / acara (opsional)')).toHaveValue('VIII B')
  await expect(page.getByText('2 siswa · 2 belum berkelompok')).toBeVisible()
  await page.getByRole('button', { name: 'Bagi acak sisa siswa' }).click()
  await expect(page.getByText('Gita Kelas 8B')).toBeVisible()

  await saveSession.click()
  await expect(page.locator('.pk-intro-hero h1')).toContainText('8B · Latihan Aljabar Online')
  await expect(page.locator('.pk-intro-brand')).toContainText('VIII B')
  await expect(page.locator('.pk-session-card h3', { hasText: '8B · Latihan Aljabar Online' })).toBeVisible()

  await page.getByRole('button', { name: 'Duplikat' }).click()
  await expect(page.locator('.pk-session-card h3', { hasText: '8B · Latihan Aljabar Online (salinan)' })).toBeVisible()

  await page.getByRole('button', { name: 'Tampilkan 8B · Latihan Aljabar Online (salinan) di sampul' }).click()
  await expect(page.locator('.pk-intro-hero h1')).toContainText('8B · Latihan Aljabar Online (salinan)')
  await page.locator('.pk-intro-actions').getByRole('button', { name: 'Mulai permainan' }).click()
  const skipCountdown = page.getByRole('button', { name: 'Lewati hitung mundur' })
  await expect(skipCountdown).toBeVisible()
  await skipCountdown.click()

  await expect(page.getByRole('button', { name: 'Acak Petak', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Skor tim' })).toBeVisible()
  const lihatPapan = page.getByRole('button', { name: 'Lihat papan' })
  if (await lihatPapan.isVisible().catch(() => false)) await lihatPapan.click()
  await expect(page.getByRole('img', { name: /Papan \d+ petak/ })).toBeVisible()
  await page.locator('.pk-tile-clickable').first().click()

  await expect(page.getByRole('heading', { name: 'Pertanyaan online 1?' })).toBeVisible()
  await expect(page.getByAltText('Ilustrasi segitiga uji')).toBeVisible()
  await expect(page.getByText('Pembahasan singkat soal 1.')).toHaveCount(0)

  await page.getByRole('button', { name: /Opsi A 1/ }).click()
  await page.getByRole('button', { name: 'Kirim jawaban' }).click()

  const resultCard = page.getByRole('status').filter({ hasText: 'Jawaban benar!' })
  await expect(resultCard).toBeVisible()
  await expect(resultCard).toContainText('Pembahasan singkat soal 1.')
  await resultCard.getByRole('button', { name: 'Lanjut' }).click()
  await expect(page.getByRole('region', { name: 'Jejak petak' })).toBeVisible()

  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Akhiri' }).click()
  await expect(page.locator('.pk-recap .pk-finish-reason')).toBeVisible()
  await page.getByRole('button', { name: 'Lihat Rekap & Unduh CSV' }).click()

  await expect(page.getByRole('heading', { name: 'Rekap Per Perwakilan Siswa' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Unduh CSV' })).toHaveAttribute('href', /\/report\?format=csv$/)

  await page.goto('/?view=studio&section=reports&kind=mystery-board')
  const openReport = page.getByRole('button', { name: 'Buka hasil 8B · Latihan Aljabar Online (salinan)', exact: true })
  await openReport.click()
  const studioReport = page.getByRole('dialog', { name: 'Laporan Mystery Board' })
  await expect(studioReport.getByRole('heading', { name: 'Rekap Per Perwakilan Siswa' })).toBeVisible()
  await expect(studioReport.getByRole('link', { name: 'Unduh CSV' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(studioReport).not.toBeVisible()
  await expect(openReport).toBeFocused()
})

test('guru menyimpan rencana soal di Studio dan membuka preset tersimpan di layar kelas', async ({ page }) => {
  await setupMysteryBoardMock(page, 'teacher')
  const presetPath = `${API}/api/v1/utiplay/mystery-board/presets`
  const presets = new Map<string, Record<string, unknown>>()
  await page.route(presetPath, async (route) => {
    if (route.request().method() === 'POST') {
      const payload = route.request().postDataJSON()
      presets.set(payload.id, payload)
      await route.fulfill({ status: 201, json: { data: payload } })
    } else {
      await route.fulfill({ json: { data: [...presets.values()] } })
    }
  })
  await page.route(`${presetPath}/*`, async (route) => {
    const id = new URL(route.request().url()).pathname.split('/').at(-1)!
    await route.fulfill({ json: { data: presets.get(id) } })
  })

  await page.goto('/?view=studio')
  const gameCard = page.locator('.studio-game-card').filter({ hasText: 'Mystery Board' })
  await expect(gameCard.locator('.studio-game-art')).toHaveCSS('background-image', /mystery-board-classroom-cover.webp/)
  await gameCard.getByRole('button', { name: 'Kelola paket Mystery Board' }).click()
  await expect(page.getByRole('heading', { name: 'Mystery Board', exact: true })).toBeVisible()
  await page.getByLabel('Nama preset').fill('Fisika untuk layar kelas')
  await page.getByLabel('Jumlah tim').selectOption('4')
  const bankInput = page.getByLabel('Bank Soal terbit')
  await bankInput.selectOption('01BANKPRIVAT00000000000001')
  await page.getByLabel('Topik', { exact: true }).selectOption('Geometri')
  await expect(page.getByRole('row', { name: 'Sulit 10 2 8' })).toBeVisible()
  await expect(page.getByText('Bank masih kurang 14 PG untuk memulai.', { exact: false })).toBeVisible()
  await bankInput.selectOption('01BANKPUBLIK00000000000002')
  await page.getByLabel('Target soal Mudah').fill('6')
  await expect(page.getByRole('row', { name: 'Sulit 10 8 2' })).toBeVisible()
  await expect(page.getByRole('row', { name: 'Sedang 8 10 0' })).toBeVisible()
  await expect(page.getByText('Bank bisa dimainkan.', { exact: false })).toBeVisible()
  await page.getByLabel('Topik', { exact: true }).selectOption('Fisika')
  await page.getByText('Poin dan durasi', { exact: true }).click()
  await page.getByLabel('Poin dasar benar').fill('130')
  await page.getByRole('button', { name: 'Simpan preset' }).click()
  await expect(page.getByText('Preset tersimpan di akun.')).toBeVisible()

  await page.reload()
  const preset = page.locator('.studio-pack-card').filter({ hasText: 'Fisika untuk layar kelas' })
  await expect(preset).toBeVisible()
  await preset.getByRole('button', { name: 'Edit preset' }).click()
  await expect(page.getByLabel('Target soal Mudah')).toHaveValue('6')
  await preset.getByRole('link', { name: 'Buka di layar kelas' }).click()
  await expect(page.getByLabel('Nama sesi permainan')).toHaveValue('Fisika untuk layar kelas')
  await expect(page.getByLabel('Pilih Bank Soal (khusus Pilihan Ganda)')).toHaveValue('01BANKPUBLIK00000000000002')
  await page.getByRole('button', { name: 'Papan', exact: true }).click()
  await expect(page.getByLabel('Jumlah tim')).toHaveValue('4')
  await page.getByRole('button', { name: 'Simpan Sesi' }).click()
  await expect(page.locator('.pk-intro-hero h1')).toContainText('Fisika untuk layar kelas')

  const banklessId = 'aa0459ce-7ce1-46c0-aaf9-59af056d1211'
  presets.set(banklessId, { ...[...presets.values()][0], id: banklessId, bank_id: null })
  await page.goto(`/?game=mystery-board&preset=${banklessId}`)
  const sessionBank = page.getByLabel('Pilih Bank Soal (khusus Pilihan Ganda)')
  await expect(sessionBank).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Simpan Sesi' })).toBeDisabled()
  await sessionBank.selectOption('01BANKPUBLIK00000000000002')
  await expect(page.getByRole('button', { name: 'Simpan Sesi' })).toBeEnabled()

  await page.addInitScript(() => sessionStorage.clear())
  await page.goto('/?game=mystery-board')
  // Wait for the authenticated hub cover to load the saved session snapshot so its action buttons stop changing.
  await expect(page.locator('.pk-intro-description')).toContainText('poin/soal')
  await page.getByRole('button', { name: '+ Buat Permainan', exact: true }).click()
  const picker = page.getByLabel('Preset dari Studio')
  await picker.selectOption({ label: 'Fisika untuk layar kelas' })
  await page.getByLabel('Keterangan kelas / acara (opsional)').fill('VIII C')
  await page.getByLabel('Nama sesi permainan').fill('Latihan VIII C')
  await page.getByRole('button', { name: 'Pakai preset', exact: true }).click()
  await expect(page.getByLabel('Nama sesi permainan')).toHaveValue('Latihan VIII C')
  await expect(page.getByLabel('Keterangan kelas / acara (opsional)')).toHaveValue('VIII C')
  await expect(sessionBank).toHaveValue('01BANKPUBLIK00000000000002')
  await expect(page.getByLabel('Filter topik (opsional)')).toHaveValue('Fisika')
  const material = page.locator('#mb-panel-source')
  expect(await material.evaluate((panel) => panel.scrollHeight - panel.clientHeight)).toBeLessThanOrEqual(1)
  await page.getByRole('button', { name: 'Papan', exact: true }).click()
  await expect(page.getByLabel('Jumlah tim')).toHaveValue('4')
  await expect(page.getByLabel('Poin dasar benar')).toHaveValue('130')
  await page.getByRole('button', { name: 'Simpan Sesi' }).click()
  await expect(page.locator('.pk-intro-hero h1')).toContainText('Latihan VIII C')
})

test('tautan preset dan menu Studio meminta akun sebelum memuat preset pribadi', async ({ page }) => {
  const requests = await mockUi(page, 'guest')
  const presetUrl = '/?game=mystery-board&preset=aa0459ce-7ce1-46c0-aaf9-59af056d1211'
  await page.goto(presetUrl)
  await expect(page.getByRole('link', { name: 'Masuk sebagai guru' })).toHaveAttribute(
    'href',
    `/?view=login&return_to=${encodeURIComponent(presetUrl)}`,
  )
  await page.goto('/?view=studio&game=mystery-board')
  await expect(page.getByRole('dialog', { name: 'Masuk dulu, yuk!' })).toBeVisible()
  expect(requests.some((request) => request.includes('/mystery-board/presets'))).toBe(false)
})

test('pintasan Studio ?bank= tetap memilih Bank Soal target walaupun daftar bank dimuat belakangan', async ({ page }) => {
  await setupMysteryBoardMock(page, 'teacher', { delayBanksMs: 300 })
  await page.goto('/?game=mystery-board&bank=01BANKPUBLIK00000000000002')

  await expect(page.getByLabel('Sumber soal')).toHaveValue('bank')
  await expect(page.getByLabel('Pilih Bank Soal (khusus Pilihan Ganda)')).toHaveValue('01BANKPUBLIK00000000000002')
})

test('member publik hanya melihat Bank Soal publik dan mengisi kelompok manual tanpa akses direktori sekolah', async ({ page }) => {
  await setupMysteryBoardMock(page, 'member')
  await page.goto('/?game=mystery-board')

  await expect(page.locator('.pk-intro-brand')).toContainText(/Mode Member Utiverse/)
  await expect(page.getByRole('link', { name: 'Kelola Bank Soal' })).toHaveCount(0)

  await page.getByRole('button', { name: '+ Buat Permainan', exact: true }).click()
  const bankSelect = page.getByLabel('Pilih Bank Soal (khusus Pilihan Ganda)')
  await expect(bankSelect).toContainText('Kuis Sains Terbuka')
  await expect(bankSelect).not.toContainText('Bank Privat Guru 8A')
  await page.getByLabel('Nama sesi permainan').fill('Sesi Komunitas Sains')
  await page.getByRole('button', { name: 'Tim', exact: true }).click()
  await expect(page.getByLabel('Anggota dari Direktori Sekolah (Utiverse)')).toHaveCount(0)

  await page.getByLabel('Tambah anggota manual ke Tim Merah').fill('Raka Manual')
  await page.getByLabel('Tambah anggota manual ke Tim Merah').press('Enter')
  await expect(page.getByText('Raka Manual')).toBeVisible()

  await page.getByRole('button', { name: 'Simpan Sesi' }).click()
  await expect(page.locator('.pk-intro-hero h1')).toContainText('Sesi Komunitas Sains')
  await expect(page.locator('.pk-session-card h3', { hasText: 'Sesi Komunitas Sains' })).toBeVisible()
})

test('podium menampilkan sisa waktu putaran penentu Sudden Death (8 vs 5 dtk) sementara rekap menyimpan akumulasi (15 vs 12 dtk)', async ({ page }) => {
  const teams = [
    { index: 0, name: 'Tim Merah', members: [{ name: 'Andi' }] },
    { index: 1, name: 'Tim Biru', members: [{ name: 'Bima' }] },
    { index: 2, name: 'Tim Hijau', members: [{ name: 'Citra' }] },
  ]
  const seededMatch: MockMatch = {
    id: '01MBMATCHSD2CYCLE000000001',
    title: 'Final 2 Putaran Sudden Death',
    class_name: 'VIII A',
    classroom_id: 'cls-8a',
    source_type: 'bank',
    bank: { id: '01BANKPRIVAT00000000000001', title: 'Bank Privat Guru 8A', subject: 'Matematika', version: 2 },
    status: 'finished',
    phase: 'ceremony',
    sequence: 28,
    server_now: Date.now(),
    deadline_ms: null,
    remaining_ms: null,
    round: 3,
    config: {
      team_count: 3,
      tiles_per_team: 3,
      rounds: 1,
      risk: 'easy',
      bombs_per_team: 0,
      points_per_question: 100,
      wrong_penalty: 0,
      seconds_per_question: 20,
      timing_mode: 'question',
      prefer_hard_bombs: false,
      topic_filter: null,
    },
    stakes: { normal_correct: 100, normal_miss: 0, bomb_keep_correct: 150, bomb_thrown_correct: 100, bomb_miss: -50 },
    teams,
    scores: [400, 400, 100],
    throws_left: [0, 0, 0],
    correct_time_ms: [9000, 9000, 4000],
    sd_correct_time_ms: [15000, 12000, 0],
    sd_cycle_time_ms: [8000, 5000, 0],
    current_turn_index: 0,
    active_tile_id: null,
    active_answering_team: null,
    active_was_bomb: false,
    active_bomb_thrown: false,
    active_player_name: null,
    reserve_remaining: 0,
    round2_bomb_count: 0,
    sd_tied_teams: [0, 1],
    sd_cycle_queue: [0, 1],
    sd_cycle_cursor: 1,
    tie_resolution: 'sudden-death-time',
    bomb_difficulty: { requested_hard: 0, hard_assigned: 0, fallback_assigned: 0 },
    tiles: [],
    active_question: null,
    last_result: null,
    history: [
      {
        seq: 1,
        round: 3,
        picker_team: 0,
        answering_team: 0,
        player_name: 'Andi',
        player_id: null,
        tile_id: null,
        tile_number: null,
        kind: 'sudden-death',
        was_bomb: false,
        points_delta: 100,
        is_correct: true,
        timed_out: false,
        remaining_ms: 8000,
        question_id: 'q-sd-2a',
        prompt: 'Soal penentu 1?',
        options: ['A', 'B', 'C', 'D'],
        chosen_index: 0,
        answer: 0,
        explanation: 'Pembahasan singkat soal penentu.',
        image_id: null,
      },
    ],
    standings: [
      {
        index: 0,
        team: teams[0],
        score: 400,
        correct_time_ms: 9000,
        sd_time_ms: 15000,
        sd_cycle_time_ms: 8000,
        rank: 1,
        wins_by: 'sudden-death-time',
      },
      {
        index: 1,
        team: teams[1],
        score: 400,
        correct_time_ms: 9000,
        sd_time_ms: 12000,
        sd_cycle_time_ms: 5000,
        rank: 2,
        wins_by: 'score',
      },
      {
        index: 2,
        team: teams[2],
        score: 100,
        correct_time_ms: 4000,
        sd_time_ms: 0,
        sd_cycle_time_ms: 0,
        rank: 3,
        wins_by: 'score',
      },
    ],
    started_at: '2026-11-29T10:00:00Z',
    finished_at: '2026-11-29T10:08:00Z',
    created_at: '2026-11-29T10:00:00Z',
    updated_at: '2026-11-29T10:08:00Z',
    expires_at: '2026-12-13T10:08:00Z',
  }

  await setupMysteryBoardMock(page, 'teacher', { seedMatches: [seededMatch] })
  await page.goto('/?game=mystery-board')

  await page.getByRole('button', { name: 'Buka Papan & Rekap' }).click()

  const ceremony = page.getByRole('dialog', { name: /Peringkat|Juara|Membuka klasemen/ })
  await expect(ceremony).toBeVisible()
  const skipCeremony = ceremony.getByRole('button', { name: 'Lewati Animasi' })
  if (await skipCeremony.count()) await skipCeremony.click()
  await expect(ceremony.getByRole('list', { name: 'Peringkat juara' })).toContainText('8,0 dtk')
  await expect(ceremony.getByRole('list', { name: 'Peringkat juara' })).toContainText('5,0 dtk')
  await expect(ceremony.getByRole('list', { name: 'Peringkat juara' })).not.toContainText('15,0 dtk')
  await ceremony.getByRole('button', { name: 'Lanjut ke Rekap & Papan' }).click()

  const finishCard = page.locator('.pk-recap')
  await expect(finishCard.locator('.pk-finish-reason')).toContainText('8,0 dtk vs 5,0 dtk')
  await expect(finishCard.locator('.pk-recap-list')).toContainText('SD 8,0 dtk')
  await expect(finishCard.locator('.pk-recap-list')).toContainText('SD 5,0 dtk')
  await expect(finishCard.locator('.pk-recap-list')).not.toContainText('15,0 dtk')
  await expect(finishCard.locator('.pk-recap-list')).not.toContainText('12,0 dtk')

  await page.getByRole('button', { name: 'Lihat Rekap & Unduh CSV' }).click()
  const reportTable = page.locator('.pk-report-dialog')
  await expect(reportTable).toContainText('15,0 dtk')
  await expect(reportTable).toContainText('12,0 dtk')
})

test('sampul dan daftar sesi Mystery Board satu pintu berada dalam .pk-stage dengan warna teks gelap kontras, latar terang penuh, dan bebas garis bawah tombol tautan', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await setupMysteryBoardMock(page, 'teacher')
  await page.goto('/?game=mystery-board')

  const stage = page.locator('.pk-stage')
  await expect(stage.locator('.pk-intro-hero')).toBeVisible()
  await expect(stage.locator('.pk-cover-mascot')).toBeVisible()
  await expect(stage.locator('.pk-hub-shell')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sesi Kelas & Bank Soal' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Demo Cepat (Tanpa Simpan)' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Belum ada sesi tersimpan' })).toBeVisible()

  const styles = await page.evaluate(() => {
    const stageEl = document.querySelector('.pk-stage')
    const heroH1 = document.querySelector('.pk-intro-hero h1')
    const drawerHeading = document.querySelector('.pk-hub-header h2')
    const desc = document.querySelector('.pk-hub-desc')
    const inactiveChip = document.querySelector('.pk-chip-btn:not(.is-active)')
    const emptyH2 = document.querySelector('.pk-hub-empty-card h2')
    const emptyP = document.querySelector('.pk-hub-empty-card p')
    const topNav = document.querySelector('.pk-intro-topbar a.pk-pill-btn')
    const bankNav = document.querySelector('.pk-hub-top-actions a.pk-btn-soft')
    const limeBtn = document.querySelector('.pk-intro-actions .pk-btn-lime')

    const cs = (el: Element | null) => (el ? getComputedStyle(el) : null)
    return {
      stageWidth: stageEl?.getBoundingClientRect().width ?? 0,
      stageOverflowY: cs(stageEl)?.overflowY,
      stageBg: cs(stageEl)?.backgroundColor,
      heroH1Color: cs(heroH1)?.color,
      h2Color: cs(drawerHeading)?.color,
      descColor: cs(desc)?.color,
      chipColor: cs(inactiveChip)?.color,
      chipBg: cs(inactiveChip)?.backgroundColor,
      emptyH2Color: cs(emptyH2)?.color,
      emptyPColor: cs(emptyP)?.color,
      topNavColor: cs(topNav)?.color,
      topNavBg: cs(topNav)?.backgroundColor,
      topNavDecoration: cs(topNav)?.textDecorationLine,
      bankNavDecoration: cs(bankNav)?.textDecorationLine,
      limeBg: cs(limeBtn)?.backgroundColor,
      limeColor: cs(limeBtn)?.color,
    }
  })

  expect(styles.stageWidth).toBe(1440)
  expect(styles.stageOverflowY).toBe('auto')
  expect(styles.stageBg).toBe('rgb(255, 244, 223)')
  expect(styles.heroH1Color).toBe('rgb(44, 36, 73)')
  expect(styles.h2Color).toBe('rgb(44, 36, 73)')
  expect(styles.descColor).toBe('rgb(94, 80, 108)')
  expect(styles.chipColor).toBe('rgb(44, 36, 73)')
  expect(styles.chipBg).toBe('rgb(255, 255, 255)')
  expect(styles.emptyH2Color).toBe('rgb(44, 36, 73)')
  expect(styles.emptyPColor).toBe('rgb(94, 80, 108)')
  expect(styles.topNavColor).toBe('rgb(44, 36, 73)')
  expect(styles.topNavBg).toBe('rgb(255, 250, 245)')
  expect(styles.topNavDecoration).toBe('none')
  expect(styles.bankNavDecoration).toBe('none')
  expect(styles.limeBg).toBe('rgb(211, 251, 112)')
  expect(styles.limeColor).toBe('rgb(32, 43, 17)')

  await page.getByRole('button', { name: '+ Buat Permainan', exact: true }).click()
  await expect(page.locator('.pk-stage .pk-form-shell')).toBeVisible()
  const inputColor = await page.locator('#mb-title').evaluate((el) => getComputedStyle(el).color)
  expect(inputColor).toBe('rgb(44, 36, 73)')
})

test('papan 24 petak menampilkan selebrasi hadiah di proyektor dan melanjutkan giliran biasa', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  const teams = ['Merah', 'Biru', 'Amber', 'Ungu'].map((name, index) => ({
    index,
    name: `Tim ${name}`,
    members: [{ name: `${name} 1` }, { name: `${name} 2` }],
  }))
  const seeded24: MockMatch = {
    id: '01MBMATCH24TILES0000000001',
    title: 'Kuis 24 Petak',
    class_name: 'VIII C',
    classroom_id: 'cls-8a',
    source_type: 'bank',
    bank: { id: '01BANKPRIVAT00000000000001', title: 'Bank Privat Guru 8A', subject: 'Matematika', version: 2 },
    status: 'active',
    phase: 'pick',
    sequence: 2,
    server_now: Date.now(),
    deadline_ms: null,
    remaining_ms: null,
    round: 1,
    config: {
      team_count: 4,
      tiles_per_team: 6,
      rounds: 1,
      risk: 'medium',
      bombs_per_team: 1,
      points_per_question: 150,
      wrong_penalty: 25,
      seconds_per_question: 20,
      timing_mode: 'question',
      prefer_hard_bombs: true,
      topic_filter: null,
      prize_name: 'Beng-Beng',
    },
    stakes: {
      normal_correct: 150,
      normal_miss: -25,
      bomb_keep_correct: 225,
      bomb_thrown_correct: 150,
      bomb_miss: -75,
    },
    teams,
    scores: [0, 0, 0, 0],
    throws_left: [0, 0, 0, 0],
    correct_time_ms: [0, 0, 0, 0],
    sd_correct_time_ms: [0, 0, 0, 0],
    sd_cycle_time_ms: [0, 0, 0, 0],
    current_turn_index: 0,
    active_tile_id: null,
    active_answering_team: null,
    active_was_bomb: false,
    active_bomb_thrown: false,
    active_player_name: null,
    reserve_remaining: 4,
    round2_bomb_count: 0,
    sd_tied_teams: [],
    sd_cycle_queue: [],
    sd_cycle_cursor: 0,
    tie_resolution: null,
    bomb_difficulty: { requested_hard: 4, hard_assigned: 4, fallback_assigned: 0 },
    tiles: Array.from({ length: 24 }, (_, idx) => ({
      id: idx + 1,
      number: idx + 1,
      round: 1,
      opened: false,
      owner_team: null,
      thrown_to_team: null,
      kind: null,
      points_delta: null,
    })),
    active_question: null,
    last_result: null,
    history: [],
    standings: teams.map((team, index) => ({
      index,
      team,
      score: 0,
      correct_time_ms: 0,
      sd_time_ms: 0,
      sd_cycle_time_ms: 0,
      rank: 1,
      wins_by: 'score',
    })),
    started_at: '2026-11-29T10:00:00Z',
    finished_at: null,
    created_at: '2026-11-29T10:00:00Z',
    updated_at: '2026-11-29T10:00:00Z',
    expires_at: '2026-12-13T10:00:00Z',
  }

  await setupMysteryBoardMock(page, 'teacher', { seedMatches: [seeded24] })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?game=mystery-board')
  await page.getByRole('button', { name: 'Lanjutkan permainan' }).click()

  await expect(page.getByRole('img', { name: 'Papan 24 petak, 24 belum dijawab' })).toBeVisible()
  await expect(page.locator('.pk-tile')).toHaveCount(24)
  await expect(page.getByText('Soal biasa +150')).toBeVisible()
  await expect(page.getByText('Beng-Beng')).toHaveCount(0)

  await page.getByRole('button', { name: 'Jeda' }).click()
  await expect(page.getByRole('heading', { name: 'Timer berhenti sementara' })).toBeVisible()
  await page.getByRole('button', { name: 'Lanjutkan Permainan' }).click()
  await expect(page.getByRole('heading', { name: 'Timer berhenti sementara' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Acak Petak', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Pertanyaan online 1?' })).toBeVisible()
  await expect(page.getByText('Jawab benar untuk mendapat Beng-Beng.')).toBeVisible()
  await page.getByRole('button', { name: /Opsi A 1/ }).click()
  await page.getByRole('button', { name: 'Kirim jawaban' }).click()

  const resultCard = page.getByRole('status').filter({ hasText: 'Jawaban benar!' })
  await expect(resultCard).toContainText('+150')
  await expect(resultCard.getByRole('heading', { name: 'Beng-Beng' })).toBeInViewport()
  await expect(resultCard.getByText('Selamat, Tim Merah!')).toBeInViewport()
  await page.screenshot({ path: 'test-results/mystery-board-proyektor-hadiah.png' })
  await resultCard.getByRole('button', { name: 'Lanjut' }).click()
  await expect(page.getByRole('img', { name: 'Papan 24 petak, 23 belum dijawab' })).toBeVisible()
})

test('menekan Spasi saat fokus berada di petak hanya mengirim tepat satu perintah draw untuk petak tersebut', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const teams = ['Merah', 'Biru'].map((name, index) => ({
    index,
    name: `Tim ${name}`,
    members: [{ name: `${name} 1` }],
  }))
  const seeded: MockMatch = {
    id: '01MBMATCHKEYBOARD000000001',
    title: 'Uji Spasi Petak',
    class_name: 'VIII D',
    classroom_id: 'cls-8a',
    source_type: 'bank',
    bank: { id: '01BANKPRIVAT00000000000001', title: 'Bank Privat Guru 8A', subject: 'Matematika', version: 2 },
    status: 'active',
    phase: 'pick',
    sequence: 2,
    server_now: Date.now(),
    deadline_ms: null,
    remaining_ms: null,
    round: 1,
    config: {
      team_count: 2,
      tiles_per_team: 3,
      rounds: 1,
      risk: 'easy',
      bombs_per_team: 0,
      points_per_question: 100,
      wrong_penalty: 0,
      seconds_per_question: 20,
      timing_mode: 'question',
      prefer_hard_bombs: false,
      topic_filter: null,
    },
    stakes: { normal_correct: 100, normal_miss: 0, bomb_keep_correct: 150, bomb_thrown_correct: 100, bomb_miss: -50 },
    teams,
    scores: [0, 0],
    throws_left: [0, 0],
    correct_time_ms: [0, 0],
    sd_correct_time_ms: [0, 0],
    sd_cycle_time_ms: [0, 0],
    current_turn_index: 0,
    active_tile_id: null,
    active_answering_team: null,
    active_was_bomb: false,
    active_bomb_thrown: false,
    active_player_name: null,
    reserve_remaining: 2,
    round2_bomb_count: 0,
    sd_tied_teams: [],
    sd_cycle_queue: [],
    sd_cycle_cursor: 0,
    tie_resolution: null,
    bomb_difficulty: { requested_hard: 0, hard_assigned: 0, fallback_assigned: 0 },
    tiles: Array.from({ length: 6 }, (_, idx) => ({
      id: idx + 1,
      number: idx + 1,
      round: 1,
      opened: false,
      owner_team: null,
      thrown_to_team: null,
      kind: null,
      points_delta: null,
    })),
    active_question: null,
    last_result: null,
    history: [],
    standings: teams.map((team, index) => ({
      index,
      team,
      score: 0,
      correct_time_ms: 0,
      sd_time_ms: 0,
      sd_cycle_time_ms: 0,
      rank: 1,
      wins_by: 'score',
    })),
    started_at: '2026-11-29T10:00:00Z',
    finished_at: null,
    created_at: '2026-11-29T10:00:00Z',
    updated_at: '2026-11-29T10:00:00Z',
    expires_at: '2026-12-13T10:00:00Z',
  }

  const drawCommands: Array<{ action: string; tile_id?: number }> = []
  await setupMysteryBoardMock(page, 'teacher', { seedMatches: [seeded] })
  page.on('request', (req) => {
    if (req.method() === 'POST' && req.url().endsWith(`/matches/${seeded.id}/commands`)) {
      const body = req.postDataJSON() as { action: string; tile_id?: number }
      if (body.action === 'draw') drawCommands.push(body)
    }
  })

  await page.goto('/?game=mystery-board')
  await page.getByRole('button', { name: 'Lanjutkan permainan' }).click()
  await page.getByRole('button', { name: 'Lihat papan' }).click()

  const tileTwo = page.getByRole('button', { name: 'Pilih petak 02' })
  await tileTwo.focus()
  await expect(tileTwo).toBeFocused()
  await page.keyboard.press('Space')

  await expect(page.getByRole('heading', { name: 'Pertanyaan online 1?' })).toBeVisible()
  await page.waitForTimeout(900)

  expect(drawCommands).toHaveLength(1)
  expect(drawCommands[0]?.tile_id).toBe(2)
  await expect(page.getByRole('button', { name: 'Mengundi petak…' })).toHaveCount(0)
})

test('formulir sesi Mystery Board menjaga nama anggota panjang, dropdown kelas, dan input manual tetap di dalam kartu tanpa melewati batas di desktop maupun ponsel', async ({ page }) => {
  await setupMysteryBoardMock(page, 'teacher')
  await page.route(`${API}/api/v1/utiplay/directory/classes/cls-8a/students`, async (route) => {
    await route.fulfill({
      json: {
        data: {
          classroom: { id: 'cls-8a', name: 'VIII A', level: '8', year_name: '2026/2027' },
          students: [
            { id: 'stu-1', name: 'MOHAMAD RADITYANSAH PUTRA YUSUF', nis: '101', nisn: '001', gender: 'L' },
            { id: 'stu-2', name: 'SALSABILA THALIB', nis: '102', nisn: '002', gender: 'P' },
            { id: 'stu-3', name: 'MOHAMMAD RADITYA DUNGGIO', nis: '103', nisn: '003', gender: 'L' },
            { id: 'stu-4', name: 'ALYA FITRIYANTI PAKAYA', nis: '104', nisn: '004', gender: 'P' },
            { id: 'stu-5', name: 'SISWA_SANGAT_PANJANG_TANPA_SPASI_12345678901234567890', nis: '105', nisn: '005', gender: 'L' },
          ],
        },
      },
    })
  })

  await page.goto('/?game=mystery-board')
  await page.getByRole('button', { name: '+ Buat Permainan', exact: true }).click()

  await page.getByRole('button', { name: 'Papan', exact: true }).click()
  await page.getByLabel('Jumlah tim').selectOption('4')
  await page.getByRole('button', { name: 'Tim', exact: true }).click()
  await page.getByLabel('Anggota dari Direktori Sekolah (Utiverse)').selectOption('cls-8a')
  await page.getByRole('button', { name: 'Bagi acak sisa siswa' }).click()

  // Sisakan satu siswa di dropdown agar .pk-member-picker ikut diuji bersama nama manual panjang
  await page.locator('.pk-member-chips button').first().click()
  const manualInput = page.getByLabel('Tambah anggota manual ke Tim Merah')
  await manualInput.fill('PESERTA_MANUAL_EKSTREM_TANPA_SPASI_ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890')
  await manualInput.press('Enter')

  for (const vp of [
    { width: 1366, height: 768 },
    { width: 1280, height: 720 },
    { width: 1024, height: 768 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(vp)
    const audit = await page.evaluate(() => {
      const stage = document.querySelector('.pk-stage')
      const overflows: string[] = []
      const clippedPlaceholders: string[] = []
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      document.querySelectorAll('.pk-form-card:not([hidden]) input[placeholder]').forEach((el) => {
        if (!(el instanceof HTMLInputElement) || !ctx) return
        const cs = getComputedStyle(el)
        ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
        const textWidth = ctx.measureText(el.placeholder).width
        const innerWidth = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
        if (textWidth > innerWidth + 1) {
          clippedPlaceholders.push(`${el.id || el.getAttribute('aria-label')}: ${Math.round(textWidth)} > ${Math.round(innerWidth)}`)
        }
      })
      document.querySelectorAll('.pk-form-card, .pk-team-edit-card').forEach((card, cardIdx) => {
        const cr = card.getBoundingClientRect()
        card.querySelectorAll('header, input, select, button, ul, li, span, .pk-manual-member-add, .pk-directory-bar, .pk-directory-select').forEach((el) => {
          const er = el.getBoundingClientRect()
          if (er.width === 0) return
          if (er.right > cr.right + 1 || er.left < cr.left - 1) {
            overflows.push(`${card.className}#${cardIdx} -> ${el.tagName}.${el.className} (${Math.round(er.right - cr.right)}px)`)
          }
        })
      })
      return {
        stageOverflow: stage ? stage.scrollWidth - stage.clientWidth : -1,
        stageVerticalOverflow: stage ? stage.scrollHeight - stage.clientHeight : Infinity,
        footerBottom: document.querySelector('.pk-form-footer')?.getBoundingClientRect().bottom ?? Infinity,
        overflows,
        clippedPlaceholders,
      }
    })

    expect(audit.stageOverflow).toBeLessThanOrEqual(0)
    expect(audit.stageVerticalOverflow).toBeLessThanOrEqual(0)
    expect(audit.footerBottom).toBeLessThanOrEqual(vp.height)
    expect(audit.overflows).toEqual([])
    expect(audit.clippedPlaceholders).toEqual([])
  }

  await page.getByRole('button', { name: 'Materi', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Kelola Bank Soal di Studio' })).toBeInViewport({ ratio: 1 })
  expect(await page.locator('#mb-panel-source').evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
})
