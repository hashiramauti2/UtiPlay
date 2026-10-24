import { useMemo } from 'react'
import { createPuzzle, DIFFICULTIES, parseCustomWords, type Difficulty } from '../games/word-search/engine'

export function WordSearchPreview({ words, difficulty }: { words: string; difficulty: Difficulty }) {
  const preview = useMemo(() => {
    try {
      const entries = parseCustomWords(words, DIFFICULTIES[difficulty].size)
      let seed = 42
      const puzzle = createPuzzle(entries, difficulty, () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296 })
      const marked = new Set(puzzle.placements.flatMap(placement => placement.cells.map(cell => `${cell.row}:${cell.col}`)))
      return { puzzle, marked, entries, error: '' }
    } catch (problem) { return { puzzle: null, marked: new Set<string>(), entries: [], error: problem instanceof Error ? problem.message : 'Periksa daftar kata.' } }
  }, [words, difficulty])
  return <details className="studio-board-preview" open><summary>Pratinjau papan Cari Kata</summary>
    {preview.puzzle ? <><p className="studio-help">Contoh susunan {preview.puzzle.size} × {preview.puzzle.size}. Kata ditandai untuk guru; letaknya dapat berubah saat dimainkan.</p><div className="studio-preview-grid" style={{ gridTemplateColumns: `repeat(${preview.puzzle.size}, minmax(0, 1fr))` }} role="img" aria-label={`Contoh papan dengan kata ${preview.entries.join(', ')}`}>{preview.puzzle.grid.flatMap((row, r) => row.map((letter, c) => <span key={`${r}:${c}`} className={preview.marked.has(`${r}:${c}`) ? 'is-word' : ''} aria-hidden="true">{letter}</span>))}</div><p className="studio-pack-meta">{preview.entries.join(' · ')}</p></> : <p className="studio-help" role="status">{words.trim() ? preview.error : 'Isi minimal tiga kata untuk melihat contoh papan.'}</p>}
  </details>
}
