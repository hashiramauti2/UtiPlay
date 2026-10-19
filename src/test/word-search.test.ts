import { describe, expect, it } from 'vitest'
import { DIFFICULTIES, THEMES, createPuzzle, formatTime, matchSelection, normalizeWord, parseCustomWords, selectionPath, type Difficulty } from '../games/word-search/engine'
import { getGame } from '../games/registry'

function seededRandom(seed: number) {
  let state = seed
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296 }
}

describe('Cari Kata', () => {
  it('registers a standalone game without a network or controller requirement', async () => {
    const game = getGame('cari-kata')
    expect(game?.capabilities).toEqual(['solo', 'audio', 'fullscreen'])
    expect(game?.launchPath).toBe('?game=cari-kata&view=play')
    await expect(game?.load()).resolves.toMatchObject({ wordSearchGame: { slug: 'cari-kata' } })
  })

  for (const difficulty of Object.keys(DIFFICULTIES) as Difficulty[]) {
    it(`places every requested word within the ${difficulty} board over 40 seeds`, () => {
      const config = DIFFICULTIES[difficulty]
      for (const theme of THEMES) {
        const words = theme.words.slice(0, config.count)
        for (let seed = 0; seed < 40; seed++) {
          const puzzle = createPuzzle(words, difficulty, seededRandom(seed))
          expect(puzzle.grid).toHaveLength(config.size)
          expect(puzzle.placements.map(({ word }) => word)).toEqual(words)
          for (const { word, cells } of puzzle.placements) {
            expect(cells.map(({ row, col }) => puzzle.grid[row][col]).join('')).toBe(word)
            expect(matchSelection(puzzle, cells[0], cells.at(-1)!)?.word).toBe(word)
            expect(matchSelection(puzzle, cells.at(-1)!, cells[0])?.word).toBe(word)
            const direction = [cells[1].row - cells[0].row, cells[1].col - cells[0].col]
            expect(config.directions.some(([row, col]) => row === direction[0] && col === direction[1])).toBe(true)
          }
          expect(puzzle.grid.every((row) => row.length === config.size && row.every((letter) => /^[A-Z]$/.test(letter)))).toBe(true)
        }
      }
    })
  }

  it('keeps dense, longest-word custom lists solvable without silently dropping words', () => {
    const words = ['ABCDEFGH', 'IJKLMNOP', 'QRSTUVWX', 'YZABCDEF', 'GHIJKLMN', 'OPQRSTUV', 'WXYZABCD', 'EFGHIJKL']
    const puzzle = createPuzzle(words, 'easy', () => 0)
    expect(puzzle.placements).toHaveLength(words.length)
    puzzle.placements.forEach(({ word, cells }) => expect(cells.map(({ row, col }) => puzzle.grid[row][col]).join('')).toBe(word))
  })

  it('supports phrases, accents and separators while rejecting invalid or duplicate words', () => {
    expect(normalizeWord('tata-surya')).toBe('TATASURYA')
    expect(parseCustomWords('Café, Bumi; Tata Surya\nBulan', 10)).toEqual(['CAFE', 'BUMI', 'TATASURYA', 'BULAN'])
    for (const input of ['', 'a,b,c', 'Bumi,BUMI,Bulan', 'BUMI, bulan, planet123', 'TATA SURYA, BUMI, BULAN']) {
      expect(() => parseCustomWords(input, 8)).toThrow()
    }
    expect(() => parseCustomWords('AA,AB,AC,AD,AE,AF,AG,AH,AI', 8)).toThrow()
    expect(() => createPuzzle(['TOOLONGWORD'], 'easy')).toThrow()
    expect(() => createPuzzle([], 'easy')).toThrow()
  })

  it('accepts horizontal, vertical and diagonal lines but rejects bent or out-of-bounds selections', () => {
    expect(selectionPath({ row: 0, col: 0 }, { row: 2, col: 2 }, 8)).toEqual([{ row: 0, col: 0 }, { row: 1, col: 1 }, { row: 2, col: 2 }])
    expect(selectionPath({ row: 0, col: 0 }, { row: 2, col: 3 }, 8)).toEqual([])
    expect(selectionPath({ row: -1, col: 0 }, { row: 2, col: 0 }, 8)).toEqual([])
    expect(selectionPath({ row: 0, col: 0 }, { row: 8, col: 0 }, 8)).toEqual([])
    const puzzle = createPuzzle(['BUMI', 'LAUT', 'AWAN'], 'easy', seededRandom(5))
    expect(matchSelection(puzzle, { row: 0, col: 0 }, { row: 0, col: 0 })).toBeNull()
  })

  it('can find both words when the custom list contains a word and its reverse', () => {
    const puzzle = createPuzzle(['LIVE', 'EVIL', 'CAT'], 'easy', seededRandom(3))
    for (const { word, cells } of puzzle.placements) expect(matchSelection(puzzle, cells[0], cells.at(-1)!)?.word).toBe(word)
  })

  it('formats elapsed time without a minute wrap or negative values', () => {
    expect(formatTime(0)).toBe('00:00')
    expect(formatTime(61999)).toBe('01:01')
    expect(formatTime(3600000)).toBe('60:00')
    expect(formatTime(-5)).toBe('00:00')
  })
})
