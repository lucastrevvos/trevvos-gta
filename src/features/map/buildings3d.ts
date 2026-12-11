import type { ExpressionSpecification, FillExtrusionLayerSpecification } from 'maplibre-gl'

export const BUILDINGS_LAYER_ID = 'city-buildings-3d'
export const BUILDINGS_MIN_ZOOM = 14
export const ESTIMATED_HEIGHT_METERS = 6

export interface BuildingHeight {
  height: number
  base: number
  estimatedLocally: boolean
}

function positiveNumber(value: unknown): number {
  if (typeof value !== 'number' && typeof value !== 'string') return 0
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : 0
}

// O provedor não distingue medições de alturas derivadas de andares/defaults.
export function resolveBuildingHeight(properties: Record<string, unknown>): BuildingHeight {
  const provided = positiveNumber(properties.render_height) || positiveNumber(properties.height)
  const height = provided || ESTIMATED_HEIGHT_METERS
  const rawBase = properties.render_min_height
  const renderedBase = typeof rawBase === 'number' || typeof rawBase === 'string' ? Number(rawBase) : NaN
  const base = Math.min(height, Number.isFinite(renderedBase) && renderedBase >= 0 ? renderedBase : positiveNumber(properties.min_height))
  return { height, base, estimatedLocally: provided === 0 }
}

const providedHeight: ExpressionSpecification = [
  'case', ['>', ['to-number', ['get', 'render_height'], 0], 0], ['to-number', ['get', 'render_height'], 0],
  ['>', ['to-number', ['get', 'height'], 0], 0], ['to-number', ['get', 'height'], 0], 0,
]
const height: ExpressionSpecification = ['case', ['>', providedHeight, 0], providedHeight, ESTIMATED_HEIGHT_METERS]
const providedBase: ExpressionSpecification = [
  'case', ['all', ['has', 'render_min_height'], ['!=', ['get', 'render_min_height'], null],
    ['>=', ['to-number', ['get', 'render_min_height'], -1], 0]], ['to-number', ['get', 'render_min_height'], 0],
  ['max', 0, ['to-number', ['get', 'min_height'], 0]],
]

export function createBuildingsLayer(): FillExtrusionLayerSpecification {
  return {
    id: BUILDINGS_LAYER_ID, type: 'fill-extrusion', source: 'city', 'source-layer': 'building',
    minzoom: BUILDINGS_MIN_ZOOM,
    filter: ['!', ['in', ['to-string', ['get', 'hide_3d']], ['literal', ['true', '1', 'yes']]]],
    layout: { visibility: 'none' },
    paint: {
      'fill-extrusion-height': height,
      'fill-extrusion-base': ['min', height, providedBase],
      'fill-extrusion-color': ['case', ['>', providedHeight, 0], '#597889', '#b79156'],
      'fill-extrusion-opacity': 1,
      'fill-extrusion-vertical-gradient': true,
    },
  }
}
