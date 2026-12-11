import type { CharacterState } from './characterMotion'
import type { CameraMode } from './followCamera'

export const CHARACTER_LAYER_ID = 'trevvos-static-character'

export const CHARACTER_CONFIG = {
  modelUrl: '/models/trevvos-citizen.glb',
  longitude: -48.54975,
  latitude: -27.59750,
  place: 'Praça XV de Novembro',
  heightMeters: 1.75,
  headingDegrees: 0, // Norte; o GLB original tem frente +Z e eixo vertical +Y.
  footOffsetMeters: 0.03,
  inspectionZoom: 21.5,
  inspectionBearing: 180,
} as const

export interface CharacterConfig {
  modelUrl: string
  longitude: number
  latitude: number
  place: string
  heightMeters: number
  headingDegrees: number
  footOffsetMeters: number
  inspectionZoom: number
  inspectionBearing: number
}

export interface CharacterGround {
  kind: 'flat' | 'terrain' | 'pending'
  elevation: number | null
}
export interface CharacterControls {
  focus: () => boolean
  retry: () => void
  setControl: (enabled: boolean) => boolean
  setCamera: (mode: CameraMode) => void
  setMinimap: (enabled: boolean) => void
}
export interface CharacterCallbacks {
  onCharacterStatus?: (status: 'loading' | 'ready' | 'error') => void
  onCharacterGround?: (ground: CharacterGround) => void
  onCharacterController?: (controls: CharacterControls | null) => void
  onCharacterState?: (state: CharacterState) => void
  onCharacterControl?: (enabled: boolean) => void
  onCameraMode?: (mode: CameraMode) => void
  onMinimapRoads?: (paths: string[]) => void
}
