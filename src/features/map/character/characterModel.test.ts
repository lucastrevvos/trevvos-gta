import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, Texture, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MercatorCoordinate } from 'maplibre-gl'
import { expect, test, vi } from 'vitest'
import { CHARACTER_CONFIG } from './characterConfig'
import { characterMatrix, disposeCharacter, normalizeCharacter } from './characterModel'
import { createCharacterAnimation } from './characterAnimation'
import { createCharacterState } from './characterMotion'

test('GLB local original é autocontido, baixo em polígonos e tem altura de 1,75 m', async () => {
  const bytes = await readFile(resolve('public/models/trevvos-citizen.glb'))
  expect(bytes.readUInt32LE(0)).toBe(0x46546c67)
  expect(bytes.readUInt32LE(4)).toBe(2)
  const json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()) as {
    buffers: { uri?: string }[]; images?: unknown[]; animations?: unknown[]
  }
  expect(json.buffers.every((buffer) => !buffer.uri)).toBe(true)
  expect(json.images ?? []).toHaveLength(0)
  expect(json.animations ?? []).toHaveLength(0)
  const gltf = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
  const bounds = new Box3().setFromObject(gltf.scene)
  expect(bounds.getSize(new Vector3()).y).toBeCloseTo(1.75, 5)
  expect(bounds.min.y).toBeCloseTo(0, 5)
  expect(gltf.scene.getObjectByName('Trevvos_Citizen')?.userData).toMatchObject({ original: true, license: 'MIT' })
  let triangles = 0
  let meshes = 0
  gltf.scene.traverse((object) => {
    if (!(object instanceof Mesh)) return
    meshes++
    triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3
  })
  expect(meshes).toBe(17)
  expect(triangles).toBeLessThan(1500)
  expect(bytes.byteLength).toBeLessThan(60_000)
  const animate = createCharacterAnimation(gltf.scene)
  const state = { ...createCharacterState(CHARACTER_CONFIG), animation: 'walk' as const, distanceMeters: 0.3 }
  animate(state)
  const leftLeg = gltf.scene.getObjectByName('leg_left')!
  const rightLeg = gltf.scene.getObjectByName('leg_right')!
  const leftArm = gltf.scene.getObjectByName('arm_left')!
  expect(leftLeg.rotation.x).toBeCloseTo(-rightLeg.rotation.x)
  expect(leftArm.rotation.x * leftLeg.rotation.x).toBeLessThan(0)
  expect(Math.abs(leftLeg.rotation.x)).toBeGreaterThan(0.4)
  animate({ ...state, animation: 'idle' })
  expect(leftLeg.rotation.x).toBeCloseTo(0)
  expect(leftArm.rotation.x).toBeCloseTo(0)
  disposeCharacter(gltf.scene)
})

test('normalização corrige unidades e posiciona os pés, recusando modelo vazio', () => {
  const mesh = new Mesh(new BoxGeometry(2, 4, 2), new MeshStandardMaterial())
  mesh.position.set(10, 10, 10)
  const model = normalizeCharacter(mesh, 1.75)
  const bounds = new Box3().setFromObject(model)
  expect(bounds.min.y).toBeCloseTo(0)
  expect(bounds.getSize(new Vector3()).y).toBeCloseTo(1.75)
  expect(bounds.getCenter(new Vector3()).x).toBeCloseTo(0)
  expect(() => normalizeCharacter(new Group(), 1.75)).toThrow('altura válida')
  disposeCharacter(model)
})

test.each([0, 90, 180, 270])('escala métrica, solo e orientação geográfica coerentes: %s°', (headingDegrees) => {
  const config = { ...CHARACTER_CONFIG, headingDegrees }
  const matrix = characterMatrix(config, 12)
  const origin = new Vector3().applyMatrix4(matrix)
  const meters = MercatorCoordinate.fromLngLat([config.longitude, config.latitude]).meterInMercatorCoordinateUnits()
  const up = new Vector3(0, 1.75, 0).applyMatrix4(matrix).sub(origin).divideScalar(meters)
  expect(up.z).toBeCloseTo(1.75)
  expect(new MercatorCoordinate(origin.x, origin.y, origin.z).toAltitude()).toBeCloseTo(12.03)
  const forward = new Vector3(0, 0, 1).applyMatrix4(matrix).sub(origin).divideScalar(meters)
  expect(forward.x).toBeCloseTo(Math.sin(headingDegrees * Math.PI / 180))
  expect(forward.y).toBeCloseTo(-Math.cos(headingDegrees * Math.PI / 180))
})

test('recursos compartilhados e imagens são liberados uma vez, sem perder a árvore externa', () => {
  const texture = new Texture()
  const image = { close: vi.fn() }
  texture.source.data = image
  const material = new MeshStandardMaterial({ map: texture, normalMap: texture })
  const geometry = new BoxGeometry()
  const root = new Group()
  root.add(new Mesh(geometry, material), new Mesh(geometry, material))
  const parent = new Group()
  parent.add(root)
  const releaseGeometry = vi.spyOn(geometry, 'dispose')
  const releaseMaterial = vi.spyOn(material, 'dispose')
  const releaseTexture = vi.spyOn(texture, 'dispose')
  disposeCharacter(root)
  disposeCharacter(root)
  expect(releaseGeometry).toHaveBeenCalledTimes(1)
  expect(releaseMaterial).toHaveBeenCalledTimes(1)
  expect(releaseTexture).toHaveBeenCalledTimes(1)
  expect(image.close).toHaveBeenCalledTimes(1)
  expect(parent.children).toHaveLength(0)
})
