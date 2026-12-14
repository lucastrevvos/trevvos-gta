const COAST_VIEW = {
  label: 'Orla norte · inspeção',
  x: -379.94287,
  z: -1208.548648,
  yaw: 0,
  pitch: 0.12,
  distance: 6
}
// Fixed observation points, in the existing local metre frame. They do not move
// geographic entities. Shared by before/after capture and the inspection selector.
export const REFERENCE_VIEWS = {
  summerCorner: {
    label: 'Summer Floripa · banca e entorno',
    x: 13,
    z: -46,
    yaw: -0.95,
    pitch: 0.18,
    distance: 6.3
  },
  newsstand: {
    label: 'Banca Praça XV',
    x: 18,
    z: -45,
    yaw: -0.57,
    pitch: 0.14,
    distance: 6
  },
  police: {
    label: 'Posto PM · exterior',
    x: 66,
    z: -42,
    yaw: -0.53,
    pitch: 0.14,
    distance: 6
  },
  florist: {
    label: 'Floricultura · exterior',
    x: 48,
    z: -26,
    yaw: -0.57,
    pitch: 0.14,
    distance: 6
  },
  plaza: {
    label: 'Praça XV · início',
    x: 0,
    z: 0,
    yaw: 0,
    pitch: 0.35,
    distance: 5.6
  },
  cathedral: {
    label: 'Catedral Metropolitana',
    x: -5,
    z: -65,
    yaw: -0.9,
    pitch: 0,
    distance: 10
  },
  palace: {
    label: 'Palácio Cruz e Sousa',
    x: 5,
    z: -36,
    yaw: 0.99,
    pitch: 0.12,
    distance: 7
  },
  figueira: {
    label: 'Velha Figueira',
    x: 6,
    z: 23,
    yaw: 0.7,
    pitch: 0.14,
    distance: 7.5
  }
} as const
export function referenceView(value: string | null) {
  if (value === 'coast') return COAST_VIEW
  return value && Object.hasOwn(REFERENCE_VIEWS, value)
    ? REFERENCE_VIEWS[value as keyof typeof REFERENCE_VIEWS]
    : REFERENCE_VIEWS.plaza
}
