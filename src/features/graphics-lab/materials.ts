import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace
} from 'three'
function texture(kind: 'asphalt' | 'concrete' | 'stone' | 'glass' | 'grass') {
  const size = 128,
    pixels = new Uint8Array(size * size * 4)
  let seed = 72139
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const noise = (seed >>> 24) / 255
      const line =
        kind === 'stone'
          ? x % 32 === 0 || y % 16 === 0
          : kind === 'concrete'
            ? x % 64 === 0 || y % 64 === 0
            : false
      const base =
        kind === 'asphalt'
          ? 94
          : kind === 'grass'
            ? 150
            : kind === 'glass'
              ? 180
              : 218
      const value = Math.max(
        0,
        Math.min(
          255,
          base + noise * (kind === 'asphalt' ? 50 : 25) - (line ? 55 : 0)
        )
      )
      pixels.set([value, value, value, 255], (y * size + x) * 4)
    }
  const map = new DataTexture(pixels, size, size)
  map.wrapS = map.wrapT = RepeatWrapping
  map.colorSpace = SRGBColorSpace
  map.needsUpdate = true
  map.generateMipmaps = true
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.anisotropy = 4
  return map
}
export function createMaterials() {
  const asphalt = texture('asphalt'),
    concrete = texture('concrete'),
    stone = texture('stone'),
    glass = texture('glass'),
    grass = texture('grass')
  return {
    ground: new MeshStandardMaterial({
      color: '#b7b1a1',
      map: concrete,
      roughness: 0.97
    }),
    asphalt: new MeshStandardMaterial({
      color: '#53585b',
      map: asphalt,
      bumpMap: asphalt,
      bumpScale: 0.025,
      roughness: 0.88
    }),
    paving: new MeshStandardMaterial({
      color: '#d1c7ac',
      map: stone,
      bumpMap: stone,
      bumpScale: 0.025,
      roughness: 0.95
    }),
    curb: new MeshStandardMaterial({
      color: '#c8c8bd',
      map: concrete,
      roughness: 0.9
    }),
    grass: new MeshStandardMaterial({
      color: '#5d7847',
      map: grass,
      bumpMap: grass,
      bumpScale: 0.035,
      roughness: 1
    }),
    wall: [
      '#ddd1b6',
      '#b9c4bf',
      '#d9bca6',
      '#b7bec1',
      '#dad7c8',
      '#d8a7a1'
    ].map(
      (color) =>
        new MeshStandardMaterial({ color, map: concrete, roughness: 0.82 })
    ),
    roof: new MeshStandardMaterial({
      color: '#a06b4c',
      map: stone,
      roughness: 0.86
    }),
    glass: new MeshStandardMaterial({
      color: '#54777e',
      map: glass,
      metalness: 0.38,
      roughness: 0.22
    }),
    trim: new MeshStandardMaterial({ color: '#e4dbc6', roughness: 0.7 }),
    trunk: new MeshStandardMaterial({ color: '#665344', roughness: 0.98 }),
    leaf: new MeshStandardMaterial({
      color: '#537347',
      map: grass,
      roughness: 0.93
    }),
    metal: new MeshStandardMaterial({
      color: '#344542',
      metalness: 0.65,
      roughness: 0.42
    }),
    wood: new MeshStandardMaterial({ color: '#946d47', roughness: 0.85 }),
    monument: new MeshStandardMaterial({
      color: '#8d9990',
      metalness: 0.16,
      roughness: 0.7
    })
  }
}
