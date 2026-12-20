import { describe, expect, it } from 'vitest'
import { SAMPLE_AUDIO_PACK, applyChallenge, createArcadeRun, pauseArcade, startArcadeRound, validateArcadePack } from '../games/arcade/engine'
import { MAX_AUDIO_BYTES, SAMPLE_AUDIO_URL, audioBlob, isRunAudioPath, isStoredAudioPath, runAudioUrl, readAudioFile, validAudioSource } from '../games/arcade/audio-source'
import { draftOf, newArcadeQuestion, packOf } from '../studio/arcade-draft'

describe('Tebak Audio', () => {
  it('accepts owned stored-audio references without allowing arbitrary authenticated URLs', () => {
    const source = '/api/v1/utiplay/arcade/audio/01J00000000000000000000000'
    expect(isStoredAudioPath(source)).toBe(true)
    expect(validAudioSource(source)).toBe(true)
    expect(runAudioUrl(source)).toContain(source)
    const question = { ...SAMPLE_AUDIO_PACK.questions[0], audioUrl: source }
    expect(packOf(draftOf({ ...SAMPLE_AUDIO_PACK, questions: [question] })).questions[0]).toMatchObject({ audioUrl: source })
    for (const unsafe of ['https://example.com' + source, '//example.com' + source, source + '?key=secret', source + '/../private', source.replace('01J', '01I')]) {
      expect(validAudioSource(unsafe)).toBe(false)
      expect(() => runAudioUrl(unsafe)).toThrow('tidak valid')
    }
  })
  it('loads room audio through the configured API without allowing arbitrary authenticated fetches', () => {
    const path = '/api/v1/utiplay/rooms/01J00000000000000000000000/media/6'
    expect(isRunAudioPath(path)).toBe(true)
    expect(runAudioUrl(path)).toMatch(/\/api\/v1\/utiplay\/rooms\//)
    for (const unsafe of ['https://example.test' + path, path + '?token=x', path + '/../../private', path.replace('/6', '/50')]) {
      expect(isRunAudioPath(unsafe)).toBe(false)
      expect(() => runAudioUrl(unsafe)).toThrow('tidak valid')
    }
    expect(validAudioSource(path)).toBe(false)
    const liveAudio = '/api/v1/utiplay/rooms/01J00000000000000000000000/audio?round=8'
    expect(isRunAudioPath(liveAudio)).toBe(true)
    expect(runAudioUrl(liveAudio)).toMatch(/\/api\/v1\/utiplay\/rooms\/.+\/audio\?round=8$/)
    for (const unsafe of ['https://example.test' + liveAudio, liveAudio + '&token=x', liveAudio.replace('round=8', 'round=50'), liveAudio.replace('/audio', '/media')]) {
      expect(isRunAudioPath(unsafe)).toBe(false)
      expect(() => runAudioUrl(unsafe)).toThrow('tidak valid')
    }
  })
  it('preserves recording and key through validation and Studio drafts', () => {
    expect(packOf(draftOf(SAMPLE_AUDIO_PACK))).toEqual(validateArcadePack(SAMPLE_AUDIO_PACK))
    const draft = newArcadeQuestion('audio-quiz')
    expect(draft).toMatchObject({ audioUrl: '', answer: -1, prompt: '' })
    const completed = { ...draft, prompt: 'Berapa bunyi yang kamu dengar?', options: 'Dua\nTiga', answer: 1, audioUrl: SAMPLE_AUDIO_URL }
    expect(packOf({ id: 'audio', revision: 1, title: 'Tebak Audio', description: '', questions: [completed] }).questions[0]).toMatchObject({ type: 'audio-quiz', audioUrl: SAMPLE_AUDIO_URL, options: ['Dua', 'Tiga'], answer: 1 })
  })
  it.each([undefined, '', 'https://example.com/audio.mp3', 'javascript:alert(1)', 'data:text/html;base64,PHNjcmlwdD4=', '/assets/audio/arcade/../../private.wav'])('rejects unsafe audio %s', (audioUrl) => {
    expect(validAudioSource(audioUrl)).toBe(false)
    expect(() => validateArcadePack({ ...SAMPLE_AUDIO_PACK, questions: [{ ...SAMPLE_AUDIO_PACK.questions[0], audioUrl }] })).toThrow('Unggah audio')
  })
  it('bounds embedded bytes, creates a media blob and rejects invalid uploads', async () => {
    const source = 'data:audio/wav;base64,UklGRg=='
    expect(validAudioSource(source)).toBe(true)
    const blob = audioBlob(source)
    expect(blob.type).toBe('audio/wav')
    expect(await blob.text()).toBe('RIFF')
    expect(validAudioSource('data:audio/wav;base64,a')).toBe(false)
    expect(validAudioSource('data:audio/wav;base64,' + 'A'.repeat((MAX_AUDIO_BYTES / 3 + 1) * 4))).toBe(false)
    await expect(readAudioFile(new File(['not audio'], 'bad.txt', { type: 'text/plain' }))).rejects.toThrow('Pilih MP3')
    await expect(readAudioFile(new File([new Uint8Array(MAX_AUDIO_BYTES + 1)], 'large.wav', { type: 'audio/wav' }))).rejects.toThrow('750 KB')
  })
  it.each([undefined, 'learn', 'sprint', 'staged'] as const)('scores %s once, supports 50:50 and rejects paused or late answers', (mode) => {
    const pack = { ...SAMPLE_AUDIO_PACK, ...(mode ? { flow: { mode, seconds: 180, bonusSeconds: 10, bonusCapSeconds: 60 } } : {}) }
    const initial = startArcadeRound(createArcadeRun(pack, 42), 1000)
    expect(initial.orders[0]).toHaveLength(4)
    const complete = applyChallenge(initial, { kind: 'choice', index: 1 }, 2500)
    expect(complete.results[0]).toMatchObject({ status: 'complete', questionType: 'audio-quiz', submitted: 'Tiga', score: mode === 'sprint' || mode === 'staged' ? 400 : 380 })
    expect(applyChallenge(complete, { kind: 'choice', index: 1 }, 2600)).toBe(complete)
    expect(applyChallenge(initial, { kind: 'choice', index: 0 }, 2500).results[0]).toMatchObject({ status: 'incorrect', score: 0 })
    const assistance = applyChallenge({ ...initial, charges: 1 }, { kind: 'power-up' }, 1500)
    expect(assistance).toMatchObject({ charges: 0, powerUpsUsed: 1 })
    expect(assistance.eliminatedChoices).toHaveLength(2)
    expect(assistance.eliminatedChoices).not.toContain(1)
    expect(applyChallenge(pauseArcade(initial, 2000), { kind: 'choice', index: 1 }, 2100).results).toHaveLength(0)
    expect(applyChallenge(initial, { kind: 'choice', index: 1 }, (initial.deadline ?? 0) + 1).results[0]).toMatchObject({ status: 'timeout', score: 0 })
  })
})
