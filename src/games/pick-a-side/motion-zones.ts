/**
 * Pure, camera-free motion zone logic for Pick A Side.
 *
 * Frames are reduced to three tiny grayscale bands (A, TENGAH, B) and compared
 * against the previous sample. Nothing here touches the DOM, a canvas, or the
 * network, so the behaviour can be unit tested deterministically.
 */

export const MOTION_ZONE_WIDTH = 64
export const MOTION_ZONE_HEIGHT = 36
export const MOTION_SAMPLE_INTERVAL_MS = 100
export const MOTION_CALIBRATION_MS = 2_000

/** A zone becomes a candidate once it moves this many times above the room baseline. */
export const MOTION_ENTER_MULTIPLIER = 1.8
/** An active zone stays a candidate until it falls to this many times the baseline. */
export const MOTION_EXIT_MULTIPLIER = 1.2
export const MOTION_DEBOUNCE_MS = 400
export const MOTION_MIN_FRAMES = 3
export const MOTION_EMA_ALPHA = 0.5
export const MOTION_MIN_BASELINE = 0.006
export const MOTION_CONFIDENCE_SCALE = 4
export const MOTION_CALIBRATION_ALPHA = 0.2

export type MotionZoneKey = 'A' | 'B'
export type MotionZoneBand = 'a' | 'center' | 'b'
export type MotionStatus = 'calibrating' | 'idle' | 'active'

export type ZoneDeltas = Record<MotionZoneBand, number>
export type MotionActiveZones = Record<MotionZoneBand, boolean>

export type GrayZones = Record<MotionZoneBand, Uint8Array>

export type MotionConfig = {
  calibrationMs: number
  calibrationAlpha: number
  enterMultiplier: number
  exitMultiplier: number
  debounceMs: number
  minFrames: number
  emaAlpha: number
  minBaseline: number
  confidenceScale: number
}

export const DEFAULT_MOTION_CONFIG: MotionConfig = {
  calibrationMs: MOTION_CALIBRATION_MS,
  calibrationAlpha: MOTION_CALIBRATION_ALPHA,
  enterMultiplier: MOTION_ENTER_MULTIPLIER,
  exitMultiplier: MOTION_EXIT_MULTIPLIER,
  debounceMs: MOTION_DEBOUNCE_MS,
  minFrames: MOTION_MIN_FRAMES,
  emaAlpha: MOTION_EMA_ALPHA,
  minBaseline: MOTION_MIN_BASELINE,
  confidenceScale: MOTION_CONFIDENCE_SCALE,
}

export type MotionState = {
  status: MotionStatus
  baseline: number
  calibrationStartedAt: number | null
  calibrationProgress: number
  ema: ZoneDeltas
  hasEma: boolean
  active: MotionActiveZones
  candidate: MotionZoneKey | null
  candidateSince: number | null
  candidateFrames: number
  zone: MotionZoneKey | null
  confidence: number
}

export type MotionDecision = {
  zone: MotionZoneKey | null
  confidence: number
  status: MotionStatus
  deltas: ZoneDeltas
  baseline: number
  calibrationProgress: number
  active: MotionActiveZones
}

export type MotionSample = {
  deltas: ZoneDeltas
  timestampMs: number
}

export function emptyZoneDeltas(): ZoneDeltas {
  return { a: 0, center: 0, b: 0 }
}

function emptyActiveZones(): MotionActiveZones {
  return { a: false, center: false, b: false }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Converts RGBA pixels into one luminance byte per pixel. */
export function rgbaToGray(data: ArrayLike<number>, pixelCount: number): Uint8Array {
  const gray = new Uint8Array(pixelCount)
  for (let index = 0, offset = 0; index < pixelCount; index += 1, offset += 4) {
    gray[index] = (data[offset] * 77 + data[offset + 1] * 150 + data[offset + 2] * 29) >> 8
  }
  return gray
}

function meanAbsoluteDifference(previous: Uint8Array, current: Uint8Array): number {
  const length = Math.min(previous.length, current.length)
  if (length === 0) return 0
  let total = 0
  for (let index = 0; index < length; index += 1) {
    total += Math.abs(previous[index] - current[index])
  }
  return total / (length * 255)
}

/** Mean absolute luminance difference per zone, normalised to 0..1. */
export function zoneDeltas(previous: GrayZones | null, current: GrayZones): ZoneDeltas {
  if (!previous) return emptyZoneDeltas()
  return {
    a: meanAbsoluteDifference(previous.a, current.a),
    center: meanAbsoluteDifference(previous.center, current.center),
    b: meanAbsoluteDifference(previous.b, current.b),
  }
}

export function emaDeltas(previous: ZoneDeltas, current: ZoneDeltas, alpha = MOTION_EMA_ALPHA): ZoneDeltas {
  return {
    a: previous.a + (current.a - previous.a) * alpha,
    center: previous.center + (current.center - previous.center) * alpha,
    b: previous.b + (current.b - previous.b) * alpha,
  }
}

export function motionThresholds(baseline: number, config: MotionConfig = DEFAULT_MOTION_CONFIG): { enter: number; exit: number } {
  const safeBaseline = Math.max(baseline, config.minBaseline)
  return {
    enter: safeBaseline * config.enterMultiplier,
    exit: safeBaseline * config.exitMultiplier,
  }
}

/** Normalised 0..1 level used by the UI meters and the confidence value. */
export function motionMeterValue(delta: number, baseline: number, config: MotionConfig = DEFAULT_MOTION_CONFIG): number {
  const safeBaseline = Math.max(baseline, config.minBaseline)
  return clamp(delta / safeBaseline / config.confidenceScale, 0, 1)
}

export function createMotionState(status: MotionStatus = 'idle', baseline = MOTION_MIN_BASELINE): MotionState {
  return {
    status,
    baseline: Math.max(baseline, MOTION_MIN_BASELINE),
    calibrationStartedAt: null,
    calibrationProgress: status === 'active' ? 1 : 0,
    ema: emptyZoneDeltas(),
    hasEma: false,
    active: emptyActiveZones(),
    candidate: null,
    candidateSince: null,
    candidateFrames: 0,
    zone: null,
    confidence: 0,
  }
}

export function createMotionDecision(state: MotionState): MotionDecision {
  return {
    zone: state.zone,
    confidence: state.zone ? state.confidence : 0,
    status: state.status,
    deltas: state.hasEma ? state.ema : emptyZoneDeltas(),
    baseline: state.baseline,
    calibrationProgress: state.calibrationProgress,
    active: state.active,
  }
}

function strongestSide(deltas: ZoneDeltas, active: MotionActiveZones): MotionZoneKey | null {
  if (active.a && active.b) {
    if (deltas.a >= deltas.b * 1.15) return 'A'
    if (deltas.b >= deltas.a * 1.15) return 'B'
    return null
  }
  if (active.a) return 'A'
  if (active.b) return 'B'
  return null
}

function updateCalibration(
  state: MotionState,
  sample: MotionSample,
  config: MotionConfig,
): { state: MotionState; decision: MotionDecision } {
  const timestamp = sample.timestampMs
  const aggregate = (sample.deltas.a + sample.deltas.center + sample.deltas.b) / 3
  const startedAt = state.calibrationStartedAt ?? timestamp
  const nextBaseline = Math.max(
    state.calibrationStartedAt === null
      ? aggregate
      : state.baseline + (aggregate - state.baseline) * config.calibrationAlpha,
    config.minBaseline,
  )
  const elapsed = Math.max(0, timestamp - startedAt)
  const progress = clamp(elapsed / config.calibrationMs, 0, 1)

  if (elapsed >= config.calibrationMs) {
    const activeState: MotionState = {
      ...state,
      status: 'active',
      baseline: nextBaseline,
      calibrationStartedAt: startedAt,
      calibrationProgress: 1,
      ema: emptyZoneDeltas(),
      hasEma: false,
      active: emptyActiveZones(),
      candidate: null,
      candidateSince: null,
      candidateFrames: 0,
      zone: null,
      confidence: 0,
    }
    return { state: activeState, decision: createMotionDecision(activeState) }
  }

  const calibratingState: MotionState = {
    ...state,
    baseline: nextBaseline,
    calibrationStartedAt: startedAt,
    calibrationProgress: progress,
    ema: sample.deltas,
    hasEma: true,
  }
  return { state: calibratingState, decision: createMotionDecision(calibratingState) }
}

/**
 * Advances the motion state by one sampled frame.
 *
 * The returned decision is deliberately a recommendation only: the Pick A Side
 * state machine remains the source of truth and only locks when the teacher
 * presses the lock control (or enables the separate auto-lock toggle).
 */
export function decideZone(
  state: MotionState,
  sample: MotionSample,
  overrides: Partial<MotionConfig> = {},
): { state: MotionState; decision: MotionDecision } {
  const config: MotionConfig = { ...DEFAULT_MOTION_CONFIG, ...overrides }

  if (state.status === 'idle') {
    return { state, decision: createMotionDecision(state) }
  }

  if (state.status === 'calibrating') {
    return updateCalibration(state, sample, config)
  }

  const smoothed = state.hasEma
    ? emaDeltas(state.ema, sample.deltas, config.emaAlpha)
    : sample.deltas
  const thresholds = motionThresholds(state.baseline, config)
  const active: MotionActiveZones = {
    a: state.active.a ? smoothed.a > thresholds.exit : smoothed.a >= thresholds.enter,
    center: state.active.center ? smoothed.center > thresholds.exit : smoothed.center >= thresholds.enter,
    b: state.active.b ? smoothed.b > thresholds.exit : smoothed.b >= thresholds.enter,
  }

  let proposed = strongestSide(smoothed, active)
  if (proposed) {
    const proposedDelta = proposed === 'A' ? smoothed.a : smoothed.b
    if (active.center && smoothed.center >= proposedDelta) proposed = null
  }

  let candidate = state.candidate
  let candidateSince = state.candidateSince
  let candidateFrames = state.candidateFrames
  if (proposed !== state.candidate) {
    candidate = proposed
    candidateSince = sample.timestampMs
    candidateFrames = 1
  } else {
    candidateFrames = state.candidateFrames + 1
  }

  const candidateReady = candidateFrames >= config.minFrames
    && candidateSince !== null
    && sample.timestampMs - candidateSince >= config.debounceMs

  const zone = candidateReady && proposed !== state.zone ? proposed : state.zone
  const zoneDelta = zone === 'A' ? smoothed.a : zone === 'B' ? smoothed.b : 0
  const confidence = zone ? motionMeterValue(zoneDelta, state.baseline, config) : 0

  const nextState: MotionState = {
    ...state,
    ema: smoothed,
    hasEma: true,
    active,
    candidate,
    candidateSince,
    candidateFrames,
    zone,
    confidence,
    calibrationProgress: 1,
  }

  return { state: nextState, decision: createMotionDecision(nextState) }
}
