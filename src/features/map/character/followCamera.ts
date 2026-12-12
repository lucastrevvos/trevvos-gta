import { MercatorCoordinate, type Map as LibreMap, type MapLibreEvent, type PaddingOptions } from 'maplibre-gl'
import type { CharacterState } from './characterMotion'

export type CameraMode = 'free' | 'follow'
export const FOLLOW_CAMERA = { zoom: 21.2, pitch: 55, responseSeconds: 0.18, screenY: 0.62 } as const
export interface CameraPose { longitude: number; latitude: number; zoom: number; pitch: number; top: number }

export function cameraStep(current: CameraPose, target: CameraPose, delta: number) {
  const dt = Math.min(0.05, Math.max(0, Number.isFinite(delta) ? delta : 0))
  const alpha = -Math.expm1(-dt / FOLLOW_CAMERA.responseSeconds)
  const a = MercatorCoordinate.fromLngLat([current.longitude, current.latitude])
  const b = MercatorCoordinate.fromLngLat([target.longitude, target.latitude])
  const distance = Math.hypot(a.x - b.x, a.y - b.y) / b.meterInMercatorCoordinateUnits()
  const settled = distance < 0.002 && Math.abs(current.zoom - target.zoom) < 0.001 &&
    Math.abs(current.pitch - target.pitch) < 0.01 && Math.abs(current.top - target.top) < 0.1
  if (settled) return { pose: target, settled: true }
  const coordinate = new MercatorCoordinate(a.x + (b.x - a.x) * alpha, a.y + (b.y - a.y) * alpha).toLngLat()
  return { pose: { longitude: coordinate.lng, latitude: coordinate.lat,
    zoom: current.zoom + (target.zoom - current.zoom) * alpha,
    pitch: current.pitch + (target.pitch - current.pitch) * alpha,
    top: current.top + (target.top - current.top) * alpha }, settled: false }
}

export function createFollowCamera(map: LibreMap, state: CharacterState, maxPitch: number,
  onMode: (mode: CameraMode) => void) {
  let mode: CameraMode = 'free'
  let frame: number | undefined
  let previous = 0
  let disposed = false
  let originalPadding: PaddingOptions | undefined
  let paused = false

  function cancel() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    previous = 0
  }
  function tick(now: number) {
    frame = undefined
    if (disposed || paused || document.hidden || mode !== 'follow') return
    const center = map.getCenter()
    const padding = map.getPadding()
    const { pose, settled } = cameraStep({ longitude: center.lng, latitude: center.lat,
      zoom: map.getZoom(), pitch: map.getPitch(), top: padding.top ?? 0 },
    { longitude: state.longitude, latitude: state.latitude, zoom: FOLLOW_CAMERA.zoom,
      pitch: Math.min(FOLLOW_CAMERA.pitch, maxPitch), top: map.getCanvas().clientHeight * (FOLLOW_CAMERA.screenY * 2 - 1) },
    previous ? (now - previous) / 1000 : 1 / 60)
    previous = now
    // jumpTo aplica apenas o pequeno passo amortecido, nunca o alvo inteiro.
    map.jumpTo({ center: [pose.longitude, pose.latitude], zoom: pose.zoom, pitch: pose.pitch,
      padding: { ...padding, top: pose.top } }, { trevvosFollow: !settled })
    if (!settled) frame = requestAnimationFrame(tick)
    else previous = 0
  }
  function track() {
    if (!disposed && !paused && !document.hidden && mode === 'follow' && frame === undefined) frame = requestAnimationFrame(tick)
  }
  function setMode(next: CameraMode) {
    if (disposed || mode === next) return
    cancel()
    mode = next
    if (next === 'follow') {
      originalPadding ??= { ...map.getPadding() }
      map.stop()
      track()
    }
    onMode(mode)
  }
  function onInteraction(event?: MapLibreEvent) { if (event?.originalEvent) setMode('free') }
  function pause() { paused = true; cancel() }
  function resume() { paused = false; track() }
  function visibility() { if (document.hidden) pause(); else resume() }
  const interactions = ['dragstart', 'rotatestart', 'zoomstart', 'pitchstart'] as const
  for (const event of interactions) map.on(event, onInteraction)
  map.on('resize', track)
  window.addEventListener('blur', pause)
  window.addEventListener('focus', resume)
  document.addEventListener('visibilitychange', visibility)
  return { track, setMode,
    basePadding: () => originalPadding ?? map.getPadding(),
    reset() { setMode('free'); if (originalPadding && !disposed) map.easeTo({ padding: originalPadding, duration: 250 }) },
    dispose() {
    if (disposed) return
    disposed = true
    cancel()
    for (const event of interactions) map.off(event, onInteraction)
    map.off('resize', track)
    window.removeEventListener('blur', pause)
    window.removeEventListener('focus', resume)
    document.removeEventListener('visibilitychange', visibility)
    if (originalPadding) map.setPadding(originalPadding)
  } }
}
