import {
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  LineSegments,
  Mesh,
  PointLight,
  Scene,
  type WebGLRenderer
} from 'three'
import { expect, test, vi } from 'vitest'
import { createMaterials } from './materials'
import { disposePalette } from './regionResources'
import { createEnvironment, readEnvironment } from './environment'
import { createEnvironmentVisual } from './environmentVisual'

test('bounded rain, light pools, wetness and materials survive profile/weather changes; dispose is owned/idempotent', () => {
  const scene = new Scene(),
    palette = createMaterials(),
    sun = new DirectionalLight(),
    hemi = new HemisphereLight()
  scene.fog = new FogExp2('#b7d0dc', 0.0017)
  const originalRoughness = palette.asphalt.roughness
  const paletteDispose = vi.spyOn(palette.asphalt, 'dispose')
  const visual = createEnvironmentVisual(
    scene,
    { toneMappingExposure: 1 } as WebGLRenderer,
    sun,
    hemi,
    {
      lamps: [{ x: 2, y: 4.8, z: 0 }],
      materials: { ...palette, lodMaterials: [] }
    }
  )
  const rain = scene.children.find(
    (o) => o instanceof LineSegments
  ) as LineSegments
  const geometry = rain.geometry,
    attribute = geometry.attributes.position,
    release = vi.spyOn(geometry, 'dispose')
  const nightRain = readEnvironment(
    createEnvironment({ hour: 22, weather: 'rain', paused: true })
  )
  for (let i = 0; i < 100; i++)
    visual.update(nightRain, { x: i * 0.1, y: 2, z: 4 }, 'high', 1 / 60)
  expect(visual.snapshot()).toMatchObject({
    drops: 512,
    localLights: 2,
    particleBytes: 18432
  })
  expect(rain.geometry).toBe(geometry)
  expect(geometry.attributes.position).toBe(attribute)
  expect(Array.from(attribute.array).every(Number.isFinite)).toBe(true)
  expect(Math.max(...attribute.array)).toBeGreaterThan(2)
  const previousDrops = Array.from(attribute.array)
  visual.update(nightRain, { x: 10, y: 2, z: 4 }, 'high', 1 / 60)
  expect(Array.from(attribute.array)).not.toEqual(previousDrops)
  expect(palette.asphalt.roughness).toBeLessThan(originalRoughness)
  expect(palette.lamp.emissiveIntensity).toBeGreaterThan(2)
  expect(
    scene.children.filter((o) => o instanceof PointLight)
  ).toHaveLength(2)
  expect(
    scene.children
      .filter((o) => o instanceof PointLight)
      .every((o) => !o.castShadow)
  ).toBe(true)
  visual.update(nightRain, { x: 0, y: 0, z: 0 }, 'low', 0.1)
  expect(visual.snapshot()).toMatchObject({ drops: 64, localLights: 0 })
  const noEffects = { ...nightRain, effects: false }
  visual.update(noEffects, { x: 0, y: 0, z: 0 }, 'balanced', 0.2)
  expect(visual.snapshot().drops).toBe(0)
  expect(palette.asphalt.roughness).toBe(originalRoughness)
  const dome = scene.children.find((o) => o instanceof Mesh) as Mesh
  const domeRelease = vi.spyOn(dome.geometry, 'dispose')
  visual.dispose()
  visual.dispose()
  expect(release).toHaveBeenCalledOnce()
  expect(domeRelease).toHaveBeenCalledOnce()
  expect(paletteDispose).not.toHaveBeenCalled()
  expect(scene.children).toHaveLength(0)
  disposePalette(palette)
})
