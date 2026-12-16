import {
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace
} from 'three'
import { summerMaterials, summerPaving } from './summerMaterials'
function texture(
  kind:
    | 'asphalt'
    | 'concrete'
    | 'stone'
    | 'glass'
    | 'grass'
    | 'plaster'
    | 'bark'
    | 'tile'
    | 'foliage'
) {
  const size = 256,
    pixels = new Uint8Array(size * size * 4)
  let seed = 72139
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const noise = (seed >>> 24) / 255
      const line =
        kind === 'stone'
          ? x % 8 === 0 || y % 8 === 0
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
      // Original Portuguese-paving study: individual setts and sinuous dark bands.
      const wave = Math.sin((x / size) * Math.PI * 2) * 38
      const mosaic = (y + wave + size) % 128 < 28
      const value = Math.max(
        0,
        Math.min(
          255,
          (kind === 'stone'
            ? mosaic
              ? 95
              : 205
            : kind === 'tile'
              ? 165 + Math.sin((x / 8) * Math.PI) * 30
              : base) +
            noise * (kind === 'asphalt' ? 45 : 17) -
            (line ? 23 : 0) -
            (kind === 'bark'
              ? Math.pow(Math.sin(x * 0.65 + Math.sin(y * 0.03)), 8) * 30
              : 0)
        )
      )
      const angle =
        Math.sin(Math.floor(x / 16) * 4 + Math.floor(y / 16) * 7) * 1.5
      const lx =
        ((x % 16) - 8) * Math.cos(angle) + ((y % 16) - 8) * Math.sin(angle)
      const ly =
        -((x % 16) - 8) * Math.sin(angle) + ((y % 16) - 8) * Math.cos(angle)
      const alpha =
        kind === 'foliage'
          ? (lx / 7) ** 2 + (ly / 3.6) ** 2 < 1
            ? 255
            : 0
          : 255
      pixels.set([value, value, value, alpha], (y * size + x) * 4)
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
export function createMaterials(summer = false) {
  const asphalt = texture('asphalt'),
    concrete = texture('concrete'),
    stone = texture('stone'),
    glass = texture('glass'),
    grass = texture('grass'),
    plaster = texture('plaster'),
    bark = texture('bark'),
    tile = texture('tile'),
    foliage = texture('foliage')
  const materials = {
    summer: summer ? summerMaterials() : [],
    equipmentMetal: new MeshStandardMaterial({
      color: '#c1c8c6',
      metalness: 0.2,
      roughness: 0.43,
      side: DoubleSide
    }),
    equipmentCanopy: new MeshStandardMaterial({
      color: '#63b7ab',
      metalness: 0.08,
      roughness: 0.36,
      side: DoubleSide
    }),
    equipmentStucco: new MeshStandardMaterial({
      color: '#dbd4ba',
      roughness: 0.86,
      side: DoubleSide
    }),
    equipmentBrown: new MeshStandardMaterial({
      color: '#665345',
      roughness: 0.79,
      side: DoubleSide
    }),
    equipmentGlass: new MeshStandardMaterial({
      color: '#38565b',
      map: glass,
      emissive: '#162529',
      emissiveIntensity: 0.12,
      metalness: 0.12,
      roughness: 0.24,
      side: DoubleSide
    }),
    equipmentAccent: new MeshStandardMaterial({
      color: '#a33b31',
      roughness: 0.58
    }),
    equipmentPaper: new MeshStandardMaterial({
      color: '#ded4ae',
      roughness: 0.9
    }),
    equipmentFoliage: new MeshStandardMaterial({
      color: '#467144',
      roughness: 0.95
    }),
    lamp: new MeshStandardMaterial({
      color: '#e4dbc6',
      emissive: '#ffd699',
      emissiveIntensity: 0,
      roughness: 0.5
    }),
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
      color: '#e8e3d3',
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
        new MeshStandardMaterial({ color, map: plaster, roughness: 0.82 })
    ),
    roof: new MeshStandardMaterial({
      color: '#a06b4c',
      map: tile,
      roughness: 0.86
    }),
    glass: new MeshStandardMaterial({
      color: '#354d52',
      map: glass,
      metalness: 0.38,
      roughness: 0.22
    }),
    trim: new MeshStandardMaterial({ color: '#e4dbc6', roughness: 0.7 }),
    church: new MeshStandardMaterial({
      color: '#e6c368',
      map: plaster,
      roughness: 0.86
    }),
    rose: new MeshStandardMaterial({
      color: '#d88e8f',
      map: plaster,
      roughness: 0.86
    }),
    door: new MeshStandardMaterial({
      color: '#3c2b25',
      map: bark,
      roughness: 0.68
    }),
    trunk: new MeshStandardMaterial({
      color: '#756855',
      map: bark,
      bumpMap: bark,
      bumpScale: 0.05,
      roughness: 0.98
    }),
    leaf: new MeshStandardMaterial({
      color: '#7a985e',
      map: foliage,
      alphaTest: 0.4,
      side: DoubleSide,
      roughness: 0.93
    }),
    metal: new MeshStandardMaterial({
      color: '#344542',
      metalness: 0.65,
      roughness: 0.42
    }),
    wood: new MeshStandardMaterial({
      color: '#876444',
      map: bark,
      roughness: 0.85
    }),
    monument: new MeshStandardMaterial({
      color: '#8d9990',
      metalness: 0.16,
      roughness: 0.7
    })
  }
  for (const [name, value] of Object.entries(materials))
    for (const material of Array.isArray(value) ? value : [value])
      material.name = `lab/${name}`
  if (summer) {
    summerPaving(materials.paving)
    // Avoid the old square-grid bump under the new world-locked sett relief.
    materials.paving.bumpScale = 0
    materials.summer[10].map = grass
    materials.summer[10].roughness = 1
    materials.church.color.set('#e9ca83')
    materials.rose.color.set('#df9e98')
    materials.trim.color.set('#eee1cb')
    materials.glass.color.set('#597477')
    materials.glass.metalness = 0.12
    materials.glass.roughness = 0.42
    materials.trunk.color.set('#8b735a')
    materials.wall.forEach((m, i) =>
      m.color.set(['#e4d8bc', '#b9c8bc', '#dcb8a1', '#bcc9cd', '#e2ddd0', '#dca6a0'][i])
    )
  }
  return materials
}
