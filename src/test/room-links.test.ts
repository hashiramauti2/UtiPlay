import { describe, expect, it } from 'vitest'
import { scannedRoom } from '../services/room-links'

const origin = 'https://play.utiverse.app'

describe('join QR payloads', () => {
  it('recognizes existing Battle, Arena and Tournament links and PINs', () => {
    expect(scannedRoom(origin + '/join?pin=b123456', origin)).toEqual({ kind: 'pin', pin: 'B123456' })
    expect(scannedRoom(origin + '/?view=join&pin=L123456', origin)).toEqual({ kind: 'pin', pin: 'L123456' })
    expect(scannedRoom(' t123456 ', origin)).toEqual({ kind: 'pin', pin: 'T123456' })
  })

  it('keeps only the fields required by the Duel Rasi controller', () => {
    const path = '/?view=controller&online=1&match=d521c9c4-a080-4da3-9ed4-6f26a70e986a&pin=123456'
    expect(scannedRoom(origin + path + '&handoff=ignore-me', origin)).toEqual({ kind: 'controller', path })
  })

  it('ignores external URLs and routes unrelated to joining', () => {
    expect(scannedRoom('https://other.example/join?pin=L123456', origin)).toBeNull()
    expect(scannedRoom(origin + '/a/topic?pin=L123456', origin)).toBeNull()
    expect(scannedRoom('javascript:alert(1)', origin)).toBeNull()
  })
})
