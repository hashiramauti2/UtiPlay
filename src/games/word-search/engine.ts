export type Difficulty = 'easy' | 'medium' | 'hard'
export type Cell = { row: number; col: number }
export type Placement = { word: string; cells: Cell[] }
export type Puzzle = { size: number; grid: string[][]; placements: Placement[] }

export const DIFFICULTIES = {
  easy: { label: 'Santai', size: 8, count: 6, description: 'Mendatar dan menurun', directions: [[0, 1], [1, 0]] },
  medium: { label: 'Seru', size: 10, count: 8, description: 'Tambah arah diagonal', directions: [[0, 1], [1, 0], [1, 1], [1, -1]] },
  hard: { label: 'Menantang', size: 12, count: 10, description: 'Semua arah, termasuk terbalik', directions: [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, 1], [-1, -1]] },
} as const

export const THEMES = [
  { id: 'nature', name: 'Jelajah Alam', subject: 'Bahasa Indonesia', description: 'Dari puncak gunung sampai dasar laut.', words: ['HUTAN', 'LAUT', 'SUNGAI', 'GUNUNG', 'AWAN', 'HUJAN', 'BUMI', 'ANGIN', 'DANAU', 'PANTAI', 'BINTANG', 'BULAN'] },
  { id: 'animals', name: 'Animal World', subject: 'Bahasa Inggris', description: 'Kenali nama hewan dalam bahasa Inggris.', words: ['CAT', 'DOG', 'BIRD', 'FISH', 'HORSE', 'TIGER', 'ZEBRA', 'RABBIT', 'MONKEY', 'TURTLE', 'SHEEP', 'MOUSE'] },
  { id: 'science', name: 'Lab Sains', subject: 'IPA', description: 'Temukan sains di sekeliling kita.', words: ['ATOM', 'ENERGI', 'CAHAYA', 'SUHU', 'GAYA', 'BUNYI', 'GERAK', 'LISTRIK', 'MAGNET', 'UDARA', 'AIR', 'LOGAM'] },
] as const

export function cellKey(cell: Cell): string { return `${cell.row}:${cell.col}` }

export function normalizeWord(word: string): string {
  return word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s-]/g, '').toUpperCase()
}

export function parseCustomWords(input: string, size: number): string[] {
  const entries = input.split(/[,;\n]+/).map((entry) => entry.trim()).filter(Boolean)
  const words = entries.map(normalizeWord)
  if (words.some((word) => !/^[A-Z]+$/.test(word))) throw new Error('Gunakan huruf A–Z. Pisahkan kata dengan koma atau baris baru.')
  if (words.some((word) => word.length < 2 || word.length > size)) throw new Error(`Setiap kata harus terdiri dari 2–${size} huruf, tanpa menghitung spasi dan tanda hubung.`)
  if (new Set(words).size !== words.length) throw new Error('Ada kata yang sama. Gunakan setiap kata satu kali saja.')
  if (words.length < 3 || words.length > size) throw new Error(`Masukkan 3–${size} kata untuk tingkat ini.`)
  return words
}

export function shuffled<T>(items: readonly T[], random = Math.random): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

/** Every requested word is placed. Bounded retries fall back to shuffled rows. */
export function createPuzzle(words: readonly string[], difficulty: Difficulty, random = Math.random): Puzzle {
  const { size, directions } = DIFFICULTIES[difficulty]
  if (!words.length || words.length > size || new Set(words).size !== words.length || words.some((word) => !/^[A-Z]{2,}$/.test(word) || word.length > size)) {
    throw new Error('Daftar kata tidak sesuai dengan ukuran papan.')
  }
  const ordered = [...words].sort((a, b) => b.length - a.length)
  const positions = Array.from({ length: size * size }, (_, index) => ({ row: Math.floor(index / size), col: index % size }))
  let grid: string[][] = []
  let placements: Placement[] = []
  for (let attempt = 0; attempt < 40; attempt++) {
    grid = Array.from({ length: size }, () => Array<string>(size).fill(''))
    placements = []
    for (const word of ordered) {
      let placed = false
      for (const start of shuffled(positions, random)) {
        for (const [dr, dc] of shuffled(directions, random)) {
          const cells = Array.from(word, (_, index) => ({ row: start.row + dr * index, col: start.col + dc * index }))
          if (!cells.every(({ row, col }, index) => row >= 0 && col >= 0 && row < size && col < size && (!grid[row][col] || grid[row][col] === word[index]))) continue
          cells.forEach(({ row, col }, index) => { grid[row][col] = word[index] })
          placements.push({ word, cells })
          placed = true
          break
        }
        if (placed) break
      }
      if (!placed) break
    }
    if (placements.length === words.length) break
  }
  if (placements.length !== words.length) {
    grid = Array.from({ length: size }, () => Array<string>(size).fill(''))
    const rows = shuffled(Array.from({ length: size }, (_, i) => i), random)
    placements = ordered.map((word, index) => {
      const offset = Math.floor(random() * (size - word.length + 1))
      const cells = Array.from(word, (letter, col) => {
        grid[rows[index]][col + offset] = letter
        return { row: rows[index], col: col + offset }
      })
      return { word, cells }
    })
  }
  grid = grid.map((row) => row.map((letter) => letter || String.fromCharCode(65 + Math.floor(random() * 26))))
  return { size, grid, placements: words.map((word) => placements.find((item) => item.word === word)!) }
}

export function selectionPath(start: Cell, end: Cell, size: number): Cell[] {
  if ([start, end].some(({ row, col }) => !Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= size || col >= size)) return []
  const dr = end.row - start.row
  const dc = end.col - start.col
  if (dr && dc && Math.abs(dr) !== Math.abs(dc)) return []
  return Array.from({ length: Math.max(Math.abs(dr), Math.abs(dc)) + 1 }, (_, i) => ({ row: start.row + Math.sign(dr) * i, col: start.col + Math.sign(dc) * i }))
}

export function matchSelection(puzzle: Puzzle, start: Cell, end: Cell): Placement | null {
  const cells = selectionPath(start, end, puzzle.size)
  const text = cells.map(({ row, col }) => puzzle.grid[row][col]).join('')
  const reverse = [...text].reverse().join('')
  const target = puzzle.placements.find(({ word }) => word === text) ?? puzzle.placements.find(({ word }) => word === reverse)
  return target ? { word: target.word, cells } : null
}

export function formatTime(milliseconds: number): string {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000))
  return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`
}
