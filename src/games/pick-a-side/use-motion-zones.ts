import { useCallback, useEffect, useRef, useState } from 'react'
import {
  MOTION_SAMPLE_INTERVAL_MS,
  MOTION_ZONE_HEIGHT,
  MOTION_ZONE_WIDTH,
  createMotionDecision,
  createMotionState,
  decideZone,
  rgbaToGray,
  zoneDeltas,
  type GrayZones,
  type MotionDecision,
  type MotionState,
  type MotionStatus,
  type ZoneDeltas,
} from './motion-zones'

/**
 * Minimal canvas surface used by the motion sampler. Keeping the contract tiny
 * lets unit tests pass a fake canvas while the hook passes a real one.
 */
export type MotionCanvasContext = {
  drawImage: (
    source: CanvasImageSource,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ) => void
  getImageData: (sx: number, sy: number, sw: number, sh: number) => { data: ArrayLike<number> }
}

export type MotionCanvasLike = {
  width: number
  height: number
  getContext: (contextId: '2d', options?: CanvasRenderingContext2DSettings) => MotionCanvasContext | null
}

export type MotionZoneCanvases = Record<'a' | 'center' | 'b', MotionCanvasLike>

type MotionEngineOptions = {
  video: HTMLVideoElement
  canvases: MotionZoneCanvases
  isMirrored: () => boolean
  initialState?: MotionState
}

export type MotionZoneEngine = {
  /** Samples one video frame. Returns null while throttled or when the video is not ready. */
  process: (timestampMs: number) => MotionDecision | null
  /** Clears the current recommendation while keeping the calibrated baseline. */
  clearDecision: () => void
  reset: (status?: MotionStatus) => void
  dispose: () => void
  getState: () => MotionState
  getDecision: () => MotionDecision
}

function createMotionCanvases(): MotionZoneCanvases | null {
  if (typeof document === 'undefined') return null
  const makeCanvas = (): MotionCanvasLike => {
    const canvas = document.createElement('canvas')
    canvas.width = MOTION_ZONE_WIDTH
    canvas.height = MOTION_ZONE_HEIGHT
    return canvas as unknown as MotionCanvasLike
  }
  return { a: makeCanvas(), center: makeCanvas(), b: makeCanvas() }
}

function readZoneGray(
  context: MotionCanvasContext,
  video: HTMLVideoElement,
  mirrored: boolean,
  from: number,
  to: number,
): Uint8Array {
  const videoWidth = video.videoWidth
  const videoHeight = video.videoHeight
  const sourceWidth = Math.max(1, videoWidth * (to - from))
  // The stage video can be CSS-mirrored. Sampling the mirrored source keeps
  // zone A on the same side the teacher sees on screen.
  const sourceX = mirrored ? videoWidth * (1 - to) : videoWidth * from
  context.drawImage(video, sourceX, 0, sourceWidth, videoHeight, 0, 0, MOTION_ZONE_WIDTH, MOTION_ZONE_HEIGHT)
  const image = context.getImageData(0, 0, MOTION_ZONE_WIDTH, MOTION_ZONE_HEIGHT)
  return rgbaToGray(image.data, MOTION_ZONE_WIDTH * MOTION_ZONE_HEIGHT)
}

/**
 * Creates the sampling engine used by `useMotionZones`. The engine owns the
 * previous grayscale frame in memory only; it never stores or uploads pixels.
 */
export function createMotionZoneEngine({
  video,
  canvases,
  isMirrored,
  initialState = createMotionState('calibrating'),
}: MotionEngineOptions): MotionZoneEngine {
  for (const canvas of [canvases.a, canvases.center, canvases.b]) {
    canvas.width = MOTION_ZONE_WIDTH
    canvas.height = MOTION_ZONE_HEIGHT
  }

  const contexts = {
    a: canvases.a.getContext('2d', { willReadFrequently: true }),
    center: canvases.center.getContext('2d', { willReadFrequently: true }),
    b: canvases.b.getContext('2d', { willReadFrequently: true }),
  }

  let state = initialState
  let decision = createMotionDecision(initialState)
  let previousGray: GrayZones | null = null
  let lastSampleAt: number | null = null
  let disposed = false

  const process = (timestampMs: number): MotionDecision | null => {
    if (disposed) return null
    if (!contexts.a || !contexts.center || !contexts.b) return null
    if (video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) return null
    if (lastSampleAt !== null && timestampMs - lastSampleAt < MOTION_SAMPLE_INTERVAL_MS) return null
    lastSampleAt = timestampMs

    try {
      const mirrored = isMirrored()
      const currentGray: GrayZones = {
        a: readZoneGray(contexts.a, video, mirrored, 0, 0.44),
        center: readZoneGray(contexts.center, video, mirrored, 0.44, 0.56),
        b: readZoneGray(contexts.b, video, mirrored, 0.56, 1),
      }
      const deltas: ZoneDeltas = zoneDeltas(previousGray, currentGray)
      previousGray = currentGray
      const result = decideZone(state, { deltas, timestampMs })
      state = result.state
      decision = result.decision
      return decision
    } catch {
      // A detached video or a canvas read failure must never break the game.
      return null
    }
  }

  const clearDecision = (): void => {
    state = {
      ...state,
      active: { a: false, center: false, b: false },
      candidate: null,
      candidateSince: null,
      candidateFrames: 0,
      zone: null,
      confidence: 0,
    }
    decision = createMotionDecision(state)
  }

  const reset = (status: MotionStatus = 'calibrating'): void => {
    state = createMotionState(status)
    decision = createMotionDecision(state)
    previousGray = null
    lastSampleAt = null
  }

  const dispose = (): void => {
    disposed = true
    previousGray = null
    for (const canvas of [canvases.a, canvases.center, canvases.b]) {
      // Clearing the bitmap also releases the tiny pixel buffers immediately.
      canvas.width = 1
      canvas.height = 1
    }
  }

  return {
    process,
    clearDecision,
    reset,
    dispose,
    getState: () => state,
    getDecision: () => decision,
  }
}

export type UseMotionZonesOptions = {
  video: HTMLVideoElement | null
  stream: MediaStream | null
  enabled: boolean
  mirrored: boolean
}

export type MotionZonesReadout = MotionDecision & {
  clearDecision: () => void
}

/**
 * Samples at most 10 frames per second from the local camera video element and
 * returns per-zone recommendations. Detection only runs when the teacher has
 * enabled it; the manual Pick A Side controls keep working without a camera.
 */
export function useMotionZones({ video, stream, enabled, mirrored }: UseMotionZonesOptions): MotionZonesReadout {
  const [decision, setDecision] = useState<MotionDecision>(() => createMotionDecision(createMotionState('idle')))
  const stateRef = useRef<MotionState>(createMotionState('idle'))
  const engineRef = useRef<MotionZoneEngine | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const mirroredRef = useRef(mirrored)

  useEffect(() => {
    mirroredRef.current = mirrored
  }, [mirrored])

  const clearDecision = useCallback(() => {
    const engine = engineRef.current
    if (!engine) return
    engine.clearDecision()
    stateRef.current = engine.getState()
    setDecision(engine.getDecision())
  }, [])

  useEffect(() => {
    if (!enabled || !stream) {
      engineRef.current?.dispose()
      engineRef.current = null
      streamRef.current = null
      stateRef.current = createMotionState('idle')
      setDecision(createMotionDecision(stateRef.current))
      return
    }

    if (!video) {
      // The stage video is remounted between the calibration and play screens.
      // Keep the calibrated baseline in the ref while showing an idle readout.
      setDecision(createMotionDecision(createMotionState('idle')))
      return
    }

    if (streamRef.current !== stream) {
      streamRef.current = stream
      stateRef.current = createMotionState('calibrating')
    } else if (stateRef.current.status === 'idle') {
      stateRef.current = createMotionState('calibrating')
    }

    const canvases = createMotionCanvases()
    if (!canvases) {
      setDecision(createMotionDecision(createMotionState('idle')))
      return
    }

    const engine = createMotionZoneEngine({
      video,
      canvases,
      isMirrored: () => mirroredRef.current,
      initialState: stateRef.current,
    })
    engineRef.current = engine

    let cancelled = false
    let handle: number | null = null
    let kind: 'video' | 'raf' | null = null

    const publish = (next: MotionDecision) => {
      stateRef.current = engine.getState()
      setDecision(next)
    }

    const schedule = () => {
      if (cancelled) return
      if (typeof video.requestVideoFrameCallback === 'function') {
        kind = 'video'
        handle = video.requestVideoFrameCallback((now) => tick(now))
      } else {
        kind = 'raf'
        handle = requestAnimationFrame((now) => tick(now))
      }
    }

    const tick = (now: number) => {
      if (cancelled) return
      const next = engine.process(now)
      if (next) publish(next)
      schedule()
    }

    publish(engine.getDecision())
    schedule()

    return () => {
      cancelled = true
      if (handle !== null) {
        if (kind === 'video' && typeof video.cancelVideoFrameCallback === 'function') {
          video.cancelVideoFrameCallback(handle)
        } else {
          cancelAnimationFrame(handle)
        }
      }
      stateRef.current = engine.getState()
      engine.dispose()
      if (engineRef.current === engine) engineRef.current = null
    }
  }, [enabled, stream, video])

  return { ...decision, clearDecision }
}
