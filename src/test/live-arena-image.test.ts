import { describe, expect, it } from 'vitest'
import { isRuntimeImagePath, resolveArcadeImageUrl } from '../games/arcade/image-source'
import { liveImageUrl } from '../services/live-api'
import { PLAY_API_BASE_URL } from '../services/play-api'

describe('live arena & race runtime image paths', () => {
  it('resolves per-round room image and race media paths against the API origin', () => {
    const roomId = '01J00000000000000000000000'
    const roundImage = `/api/v1/utiplay/rooms/${roomId}/image?round=4`
    const raceMedia = `/api/v1/utiplay/rooms/${roomId}/media/12`

    expect(isRuntimeImagePath(roundImage)).toBe(true)
    expect(isRuntimeImagePath(raceMedia)).toBe(true)
    expect(resolveArcadeImageUrl(roundImage)).toBe(`${PLAY_API_BASE_URL}${roundImage}`)
    expect(liveImageUrl(roundImage)).toBe(`${PLAY_API_BASE_URL}${roundImage}`)
    expect(liveImageUrl(raceMedia)).toBe(`${PLAY_API_BASE_URL}${raceMedia}`)
    expect(liveImageUrl('/assets/brand/utiplay-icon.png')).toBe('/assets/brand/utiplay-icon.png')
  })
})
