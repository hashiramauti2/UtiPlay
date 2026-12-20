import { describe, expect, it, vi } from 'vitest'
import {
  MOTION_CALIBRATION_MS,
  MOTION_DEBOUNCE_MS,
  MOTION_ENTER_MULTIPLIER,
  MOTION_EXIT_MULTIPLIER,
  MOTION_MIN_BASELINE,
  MOTION_MIN_FRAMES,
  decideZone,
  createMotionState,
  emaDeltas,
  motionMeterValue,
  motionThresholds,
  rgbaToGray,
  zoneDeltas,
  type GrayZones,
  type MotionState,
  type MotionZoneBand,
  type ZoneDeltas,
} from '../games/pick-a-side/motion-zones'
import {
  createMotionZoneEngine,
  type MotionCanvasContext,
  type MotionCanvasLike,
} from '../games/pick-a-side/use-motion-zones'

const ZERO_ACTIVE: ZoneDeltas = { a: 0, center: 0, b: 0 }

function gray(value: number): Uint8Array {
  return new Uint8Array(64 * 36).fill(value)
}

function zones(a: number, center: number, b: number): GrayZones {
  return { a: gray(a), center: gray(center), b: gray(b) }
}

function calibrateState(deltas: ZoneDeltas = ZERO_ACTIVE): MotionState {
  let state = createMotionState('calibrating')
  for (let timestamp = 0; timestamp <= MOTION_CALIBRATION_MS; timestamp += 100) {
    state = decideZone(state, { deltas, timestampMs: timestamp }).state
  }
  return state
}

describe('Pick A Side motion zone pure logic', () => {
  it('computes mean absolute grayscale deltas per zone and converts RGBA luminance', () => {
    const previous = zones(10, 10, 10)
    const current = zones(110, 10, 20)
    const deltas = zoneDeltas(previous, current)

    expect(deltas.a).toBeCloseTo(100 / 255, 5)
    expect(deltas.center).toBe(0)
    expect(deltas.b).toBeCloseTo(10 / 255, 5)
    expect(zoneDeltas(null, current)).toEqual({ a: 0, center: 0, b: 0 })

    const pixel = rgbaToGray(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]), 2)
    expect(Array.from(pixel)).toEqual([255, 0])
  })

  it('applies EMA smoothing and exposes thresholds/meter values relative to baseline', () => {
    const smoothed = emaDeltas({ a: 0.2, center: 0, b: 0.4 }, { a: 0, center: 0, b: 0 }, 0.5)
    expect(smoothed.a).toBeCloseTo(0.1)
    expect(smoothed.b).toBeCloseTo(0.2)

    const thresholds = motionThresholds(MOTION_MIN_BASELINE)
    expect(thresholds.enter).toBeCloseTo(MOTION_MIN_BASELINE * MOTION_ENTER_MULTIPLIER)
    expect(thresholds.exit).toBeCloseTo(MOTION_MIN_BASELINE * MOTION_EXIT_MULTIPLIER)
    expect(motionMeterValue(0, 0)).toBe(0)
    expect(motionMeterValue(10, MOTION_MIN_BASELINE)).toBe(1)
  })

  it('calibrates for two seconds before switching to active detection', () => {
    let state = createMotionState('calibrating')
    const noise = { a: 0.004, center: 0.004, b: 0.004 }

    for (let timestamp = 0; timestamp < MOTION_CALIBRATION_MS; timestamp += 100) {
      const result = decideZone(state, { deltas: noise, timestampMs: timestamp })
      state = result.state
      expect(result.decision.status).toBe('calibrating')
      expect(result.decision.zone).toBeNull()
      expect(result.decision.calibrationProgress).toBeLessThan(1)
    }

    const finished = decideZone(state, { deltas: noise, timestampMs: MOTION_CALIBRATION_MS })
    expect(finished.decision.status).toBe('active')
    expect(finished.decision.calibrationProgress).toBe(1)
    expect(finished.state.baseline).toBeGreaterThanOrEqual(MOTION_MIN_BASELINE)
    expect(finished.decision.zone).toBeNull()
  })

  it('keeps idle state inert without sampling', () => {
    const idle = createMotionState('idle')
    const result = decideZone(idle, { deltas: { a: 0.9, center: 0, b: 0 }, timestampMs: 500 })
    expect(result.state).toBe(idle)
    expect(result.decision.status).toBe('idle')
    expect(result.decision.zone).toBeNull()
    expect(result.decision.confidence).toBe(0)
  })

  it('requires at least three consistent frames and 400 ms before publishing a zone', () => {
    let state = calibrateState()
    const strongA = { a: 0.3, center: 0, b: 0 }

    // Two frames spread far apart are still not enough.
    for (const timestamp of [1000, 1500]) {
      const result = decideZone(state, { deltas: strongA, timestampMs: timestamp }, { emaAlpha: 1 })
      state = result.state
      expect(result.decision.zone).toBeNull()
    }

    // Third consecutive frame publishes once both conditions are met.
    const third = decideZone(state, { deltas: strongA, timestampMs: 1600 }, { emaAlpha: 1 })
    expect(third.state.candidateFrames).toBeGreaterThanOrEqual(MOTION_MIN_FRAMES)
    expect(third.decision.zone).toBe('A')
    expect(third.decision.confidence).toBeGreaterThan(0.3)
    expect(third.decision.active.a).toBe(true)

    // Debounce also gates a fast burst of three frames.
    let fast = calibrateState()
    for (const timestamp of [1000, 1100, 1200, 1300]) {
      fast = decideZone(fast, { deltas: strongA, timestampMs: timestamp }, { emaAlpha: 1 }).state
      expect(fast.zone).toBeNull()
    }
    const published = decideZone(fast, { deltas: strongA, timestampMs: 1400 }, { emaAlpha: 1 })
    expect(1400 - 1000).toBeGreaterThanOrEqual(MOTION_DEBOUNCE_MS)
    expect(published.decision.zone).toBe('A')
  })

  it('holds the zone with hysteresis between exit and enter thresholds, then clears after debounce', () => {
    let state = calibrateState()
    const strongA = { a: 0.3, center: 0, b: 0 }
    for (const timestamp of [1000, 1100, 1200, 1300, 1400]) {
      state = decideZone(state, { deltas: strongA, timestampMs: timestamp }, { emaAlpha: 1 }).state
    }
    expect(state.zone).toBe('A')
    const { enter, exit } = motionThresholds(state.baseline)
    const between = { a: (enter + exit) / 2, center: 0, b: 0 }
    expect(between.a).toBeGreaterThan(exit)
    expect(between.a).toBeLessThan(enter)

    const held = decideZone(state, { deltas: between, timestampMs: 1500 }, { emaAlpha: 1 })
    expect(held.decision.active.a).toBe(true)
    expect(held.decision.zone).toBe('A')
    state = held.state

    const weak = { a: exit * 0.5, center: 0, b: 0 }
    const clearing = [1600, 1700, 1800, 1900].map((timestamp) => {
      const result = decideZone(state, { deltas: weak, timestampMs: timestamp }, { emaAlpha: 1 })
      state = result.state
      return result.decision.zone
    })
    expect(clearing).toEqual(['A', 'A', 'A', 'A'])
    expect(state.active.a).toBe(false)

    const cleared = decideZone(state, { deltas: weak, timestampMs: 2000 }, { emaAlpha: 1 })
    expect(cleared.decision.zone).toBeNull()
    expect(cleared.decision.confidence).toBe(0)
  })

  it('recommends B when B is dominant and stays silent when center or both sides dominate', () => {
    const burst = (deltas: ZoneDeltas): MotionState => {
      let state = calibrateState()
      for (const timestamp of [1000, 1100, 1200, 1300, 1400]) {
        state = decideZone(state, { deltas, timestampMs: timestamp }, { emaAlpha: 1 }).state
      }
      return state
    }

    expect(burst({ a: 0, center: 0, b: 0.3 }).zone).toBe('B')

    const centered = burst({ a: 0.2, center: 0.4, b: 0 })
    expect(centered.zone).toBeNull()
    expect(centered.active.center).toBe(true)

    const ambiguous = burst({ a: 0.3, center: 0, b: 0.31 })
    expect(ambiguous.zone).toBeNull()
  })
})

function rgbaImage(value: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(64 * 36 * 4)
  for (let pixel = 0; pixel < 64 * 36; pixel += 1) {
    const offset = pixel * 4
    data[offset] = value
    data[offset + 1] = value
    data[offset + 2] = value
    data[offset + 3] = 255
  }
  return data
}

function createFakeZone(zone: MotionZoneBand, getGray: (zone: MotionZoneBand) => number) {
  const drawImage = vi.fn()
  const context: MotionCanvasContext = {
    drawImage,
    getImageData: () => ({ data: rgbaImage(getGray(zone)) }),
  }
  const canvas: MotionCanvasLike = {
    width: 0,
    height: 0,
    getContext: () => context,
  }
  return { canvas, drawImage }
}

describe('Pick A Side motion engine with mock canvas', () => {
  it('samples mirrored zone crops, throttles to 10 fps, calibrates, debounces and clears', () => {
    const video = {
      readyState: 4,
      videoWidth: 640,
      videoHeight: 360,
    } as unknown as HTMLVideoElement
    let moving: MotionZoneBand | null = null
    const getGray = (zone: MotionZoneBand) => (moving === zone ? 220 : 20)
    const zoneA = createFakeZone('a', getGray)
    const zoneCenter = createFakeZone('center', getGray)
    const zoneB = createFakeZone('b', getGray)

    const engine = createMotionZoneEngine({
      video,
      canvases: { a: zoneA.canvas, center: zoneCenter.canvas, b: zoneB.canvas },
      isMirrored: () => true,
    })

    for (let timestamp = 0; timestamp <= 1900; timestamp += 100) {
      const decision = engine.process(timestamp)
      expect(decision?.status).toBe('calibrating')
    }
    expect(engine.process(2000)?.status).toBe('active')

    // Mirrored sampling maps displayed zone A to the camera's right side.
    expect(zoneA.drawImage).toHaveBeenCalled()
    const drawArgs = zoneA.drawImage.mock.calls[0]
    expect(drawArgs[0]).toBe(video)
    expect(drawArgs[1]).toBeCloseTo(640 * 0.56, 5)
    expect(drawArgs[2]).toBe(0)
    expect(drawArgs[3]).toBeCloseTo(640 * 0.44, 5)
    expect(drawArgs[4]).toBe(360)
    expect(drawArgs.slice(5)).toEqual([0, 0, 64, 36])
    expect(zoneCenter.drawImage.mock.calls[0][1]).toBeCloseTo(640 * 0.44, 5)
    expect(zoneCenter.drawImage.mock.calls[0][3]).toBeCloseTo(640 * 0.12, 5)
    expect(zoneB.drawImage.mock.calls[0][1]).toBeCloseTo(0, 5)
    expect(zoneB.drawImage.mock.calls[0][3]).toBeCloseTo(640 * 0.44, 5)

    // 50 ms after the last sample is throttled; 100 ms is accepted.
    expect(engine.process(2050)).toBeNull()

    moving = 'a'
    let decision = null
    for (const timestamp of [2100, 2200, 2300, 2400]) {
      decision = engine.process(timestamp)
      expect(decision?.zone).toBeNull()
    }
    decision = engine.process(2500)
    expect(decision?.zone).toBe('A')
    expect(decision?.confidence).toBeGreaterThan(0)

    engine.clearDecision()
    expect(engine.getDecision().zone).toBeNull()
    decision = engine.process(2600)
    expect(decision?.zone).toBeNull()

    // A video that is not ready yet yields no decision and does not advance.
    const notReady = { ...video, readyState: 0 } as unknown as HTMLVideoElement
    const pausedEngine = createMotionZoneEngine({
      video: notReady,
      canvases: {
        a: createFakeZone('a', getGray).canvas,
        center: createFakeZone('center', getGray).canvas,
        b: createFakeZone('b', getGray).canvas,
      },
      isMirrored: () => false,
    })
    expect(pausedEngine.process(0)).toBeNull()
    expect(pausedEngine.getDecision().status).toBe('calibrating')

    engine.dispose()
    expect(zoneA.canvas.width).toBe(1)
    expect(zoneA.canvas.height).toBe(1)
    expect(engine.process(2700)).toBeNull()
  })
})
