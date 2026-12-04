type Glyph = 'gold-medal' | 'silver-medal' | 'bronze-medal' | 'rank-shield' | 'players' | 'hourglass' | 'finish-flag' | 'trophy'

export function RaceProjectorGlyph({ name }: { name: Glyph }) {
  return <svg className="race-projector-glyph" aria-hidden="true" focusable="false">
    <use href={'/assets/live-arena/race-projector-symbols.svg#' + name} />
  </svg>
}
