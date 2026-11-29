export type SavedClassRoster = {
  id: string
  name: string
  students: string[]
  updatedAt: number
}

const STORAGE_KEY = 'utiplay.papan-kuis.classes.v1'

export const DEFAULT_CLASS_PRESETS: readonly SavedClassRoster[] = [
  {
    id: 'preset-8a',
    name: 'Contoh · Kelas VIII A',
    students: [
      'Alya Azzahra',
      'Bima Pratama',
      'Citra Lestari',
      'Damar Wijaya',
      'Eka Putri',
      'Faris Hakim',
      'Gita Nabila',
      'Hafiz Ramadhan',
      'Intan Permata',
      'Jihan Safitri',
      'Kevin Mahendra',
      'Laila Husna',
    ],
    updatedAt: 0,
  },
  {
    id: 'preset-8b',
    name: 'Contoh · Kelas VIII B',
    students: [
      'Miko Saputra',
      'Nisa Amelia',
      'Oki Kurniawan',
      'Putri Rahayu',
      'Qori Hidayat',
      'Rani Oktavia',
      'Salsa Maulida',
      'Taufik Hidayah',
      'Umar Faruq',
      'Vina Anggraini',
      'Wildan Firdaus',
      'Zahra Salsabila',
    ],
    updatedAt: 0,
  },
]

/** Parse pasted lines or comma/semicolon-separated student names cleanly. */
export function parseStudentRosterText(raw: string): string[] {
  const seen = new Set<string>()
  const names: string[] = []
  for (const chunk of raw.split(/[\r\n,;]+/)) {
    const cleaned = chunk
      .replace(/^\s*(?:\d+[.):-]\s*|[-*•]\s*)/, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 60)
    if (!cleaned) continue
    const key = cleaned.toLocaleLowerCase('id-ID')
    if (seen.has(key)) continue
    seen.add(key)
    names.push(cleaned)
    if (names.length >= 100) break
  }
  return names
}

/** Deal class students round-robin across teams so every team gets balanced rotation. */
export function distributeStudentsToTeams(
  students: readonly string[],
  teamCount: number,
  shuffleOrder = true,
  random = Math.random,
): string[][] {
  const count = Math.max(2, Math.min(4, Math.floor(teamCount)))
  const groups = Array.from({ length: count }, () => [] as string[])
  const pool = [...students]
  if (shuffleOrder) {
    for (let index = pool.length - 1; index > 0; index -= 1) {
      const other = Math.floor(random() * (index + 1))
      const current = pool[index]
      pool[index] = pool[other]
      pool[other] = current
    }
  }
  pool.forEach((student, index) => {
    groups[index % count].push(student)
  })
  return groups
}

export function loadSavedClasses(): SavedClassRoster[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is SavedClassRoster => {
      if (!item || typeof item !== 'object') return false
      const entry = item as Partial<SavedClassRoster>
      return typeof entry.id === 'string'
        && typeof entry.name === 'string'
        && Array.isArray(entry.students)
        && entry.students.every(student => typeof student === 'string')
    })
  } catch {
    return []
  }
}

function persistClasses(classes: readonly SavedClassRoster[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(classes))
  } catch {
    // Storage may be unavailable in private browsing or locked test profiles.
  }
}

export function saveClassRoster(name: string, students: readonly string[]): SavedClassRoster[] {
  const cleanName = name.replace(/\s+/g, ' ').trim().slice(0, 48)
  const cleanStudents = parseStudentRosterText(students.join('\n'))
  if (!cleanName || cleanStudents.length === 0) return loadSavedClasses()

  const existing = loadSavedClasses()
  const matched = existing.find(item => item.name.toLocaleLowerCase('id-ID') === cleanName.toLocaleLowerCase('id-ID'))
  const record: SavedClassRoster = {
    id: matched?.id ?? `kelas-${Date.now().toString(36)}`,
    name: cleanName,
    students: cleanStudents,
    updatedAt: Date.now(),
  }
  const updated = [record, ...existing.filter(item => item.id !== record.id)].slice(0, 24)
  persistClasses(updated)
  return updated
}

export function deleteSavedClass(id: string): SavedClassRoster[] {
  const updated = loadSavedClasses().filter(item => item.id !== id)
  persistClasses(updated)
  return updated
}
