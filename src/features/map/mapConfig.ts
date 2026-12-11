export interface MapView {
  longitude: number
  latitude: number
  zoom: number
  bearing: number
  pitch?: number
}

// Posição virtual inicial; não representa a localização física do usuário.
export const INITIAL_MAP_VIEW: MapView = {
  longitude: -48.5482,
  latitude: -27.5969,
  zoom: 13.5,
  bearing: -18,
}

export const INITIAL_LOCATION_NAME = 'Florianópolis'
export const MAP_LOAD_TIMEOUT_MS = 20_000
