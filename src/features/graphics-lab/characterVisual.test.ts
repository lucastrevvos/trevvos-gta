import { readFile } from 'node:fs/promises'
import {
  AnimationMixer,
  Box3,
  BoxGeometry,
  Mesh,
  MeshStandardMaterial,
  SkinnedMesh,
  Vector3
} from 'three'
import { afterEach, expect, test, vi } from 'vitest'
import { loadSource } from '../../../scripts/avatar/load-source.mjs'
import { disposeCharacter } from '../../shared/avatarAsset'
import {
  createCharacterVisual,
  type CharacterVisual,
  type VisualMotion
} from './characterVisual'
import { parseLocomotion } from './assets'

const live: CharacterVisual[] = []
afterEach(() => {
  for (const visual of live.splice(0)) {
    visual.dispose()
    disposeCharacter(visual.model)
  }
  vi.restoreAllMocks()
})
async function fixture() {
  const source = await loadSource(),
    settings = parseLocomotion(
      JSON.parse(
        await readFile('public/models/human/locomotion.json', 'utf8')
      )
    )
  source.animations = [
    ...source.animations.filter((clip) =>
      ['idle', 'walk'].includes(clip.name)
    ),
    settings.run
  ]
  source.userData.characterVariant = 'human'
  source.userData.locomotion = settings
  const visual = createCharacterVisual(source)
  live.push(visual)
  const motion: VisualMotion = {
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    speed: 0,
    distance: 0,
    animation: 'idle'
  }
  visual.update(motion, 0)
  function step(state: 'idle' | 'walk' | 'run', frames = 1) {
    const speed = state === 'run' ? 4.5 : state === 'walk' ? 1.5 : 0
    for (let i = 0; i < frames; i++) {
      motion.speed = speed
      motion.animation = state
      motion.distance += speed / 60
      motion.z -= speed / 60
      visual.update(motion, 1 / 60)
      visual.model.updateMatrixWorld(true)
    }
  }
  return { visual, motion, step, source }
}
test('GLB real tem skinning normalizado, 55 juntas e clipes completos na escala de 1,75m', async () => {
  const source = await loadSource(),
    model = createCharacterVisual(source)
  live.push(model)
  expect(
    new Box3().setFromObject(model.model).getSize(new Vector3()).y
  ).toBeCloseTo(1.75, 5)
  let meshes = 0
  source.traverse((object) => {
    if (!(object instanceof SkinnedMesh)) return
    meshes++
    expect(object.skeleton.bones).toHaveLength(55)
    expect(object.geometry.index!.count / 3).toBe(27997)
    const weights = object.geometry.attributes.skinWeight
    for (let i = 0; i < weights.count; i++)
      expect(
        weights.getX(i) +
          weights.getY(i) +
          weights.getZ(i) +
          weights.getW(i)
      ).toBeCloseTo(1, 3)
  })
  expect(meshes).toBe(1)
  const f = await fixture()
  expect(f.visual.snapshot().kind).toBe('human')
  expect(f.source.animations.map((clip) => clip.name)).toEqual([
    'idle',
    'walk',
    'run'
  ])
})
test('mixer faz blending contínuo idle/walk/run; distância e velocidade reais comandam fase', async () => {
  const { visual, step } = await fixture()
  step('walk')
  expect(visual.snapshot().weights.walk).toBeGreaterThan(0)
  expect(visual.snapshot().weights.walk).toBeLessThan(0.5)
  step('walk', 90)
  expect(visual.snapshot().weights.walk).toBeGreaterThan(0.99)
  expect(visual.snapshot().playbackRate).toBeCloseTo(1.1795, 2)
  step('run')
  const transition = visual.snapshot()
  expect(transition.weights.run).toBeLessThan(0.5)
  expect(transition.weights.walk).toBeGreaterThan(0.5)
  step('run', 90)
  const run = visual.snapshot()
  expect(run.weights.run).toBeGreaterThan(0.99)
  expect(run.playbackRate).toBeCloseTo(1)
  expect(run.weights.idle + run.weights.walk + run.weights.run).toBeCloseTo(
    1,
    7
  )
  const phase = run.phase
  step('idle', 90)
  expect(visual.snapshot().weights.idle).toBeGreaterThan(0.99)
  expect(visual.snapshot().phase).toBe(phase)
})
test('repouso respira sem mover a raiz e giro usa arco curto com limite angular', async () => {
  const { visual, source, motion, step } = await fixture()
  const hips = source.getObjectByName('hips')!,
    before = hips.position.clone()
  step('idle', 40)
  expect(hips.position.distanceTo(before)).toBeGreaterThan(0.001)
  expect(visual.model.position.toArray()).toEqual([0, 0, 0])
  motion.heading = Math.PI
  step('idle')
  expect(visual.snapshot().heading).toBeLessThanOrEqual(8 / 60 + 1e-6)
  step('idle', 100)
  const previous = visual.snapshot().heading
  motion.heading = -Math.PI + 0.1
  step('idle')
  expect(visual.snapshot().heading - previous).toBeGreaterThan(0)
  expect(visual.snapshot().heading - previous).toBeLessThan(0.1)
})
test('delta/retomada e bloqueio não avançam passos; apresentação não altera a simulação', async () => {
  const { visual, motion, step } = await fixture()
  step('walk', 45)
  const phase = visual.snapshot().phase
  const stopped = Object.freeze({
    ...motion,
    speed: 0,
    animation: 'run' as const
  })
  visual.update(stopped, 100)
  expect(visual.snapshot().phase).toBe(phase)
  expect(visual.snapshot().weights.idle).toBeGreaterThan(0.4)
  expect(visual.model.position.toArray()).toEqual([
    stopped.x,
    stopped.y,
    stopped.z
  ])
  visual.update({ ...motion, distance: motion.distance + 100 }, 100)
  expect(visual.snapshot().phase).toBe(phase)
  visual.dispose()
  const position = visual.model.position.clone()
  visual.update({ ...motion, x: 100 }, 1)
  expect(visual.model.position).toEqual(position)
})

test('fase acompanha distância a 10 FPS e quantização física a 144 FPS sem trocar clipes', async () => {
  const { visual, motion } = await fixture()
  motion.animation = 'run'
  motion.speed = 4.5
  motion.distance = 0.45
  visual.update(motion, 0.1)
  const before = visual.snapshot().phase
  expect(before).toBeGreaterThan(0)
  motion.distance += 4.5 / 120
  visual.update(motion, 1 / 144)
  expect(visual.snapshot().phase).toBeGreaterThan(before)
  expect(visual.snapshot().playbackRate).toBeCloseTo(1)
})
test('apoio dos pés tem baixo deslizamento no plano nas fases de contato calibradas', async () => {
  const { visual, source, step } = await fixture()
  const foot = source.getObjectByName('foot_L')!,
    measured: Record<string, number[]> = { walk: [], run: [] }
  for (const state of ['walk', 'run'] as const) {
    step(state, 180)
    let previous: { z: number; phase: number } | null = null
    for (let frame = 0; frame < 240; frame++) {
      step(state)
      const phase = visual.snapshot().phase,
        z = foot.getWorldPosition(new Vector3()).z
      const low = state === 'walk' ? 0.14 : 0.06,
        high = state === 'walk' ? 0.38 : 0.16
      if (
        previous &&
        phase > low &&
        phase < high &&
        previous.phase > low &&
        phase > previous.phase
      )
        measured[state].push(Math.abs(z - previous.z))
      previous = { z, phase }
    }
  }
  expect(measured.walk.length).toBeGreaterThan(10)
  expect(measured.run.length).toBeGreaterThan(5)
  expect(Math.max(...measured.walk)).toBeLessThan(0.008)
  expect(Math.max(...measured.run)).toBeLessThan(0.008)
})
test('mixer e skeleton compartilhado liberam caches/bone texture uma vez; original segue disponível', async () => {
  const { visual, source } = await fixture()
  const stop = vi.spyOn(AnimationMixer.prototype, 'stopAllAction'),
    uncache = vi.spyOn(AnimationMixer.prototype, 'uncacheRoot')
  const mesh = source.getObjectByProperty(
    'isSkinnedMesh',
    true
  ) as SkinnedMesh
  mesh.skeleton.computeBoneTexture()
  const release = vi.spyOn(mesh.skeleton.boneTexture!, 'dispose')
  source.add(mesh.clone())
  visual.dispose()
  visual.dispose()
  expect(stop).toHaveBeenCalledOnce()
  expect(uncache).toHaveBeenCalledOnce()
  disposeCharacter(visual.model)
  expect(release).toHaveBeenCalledOnce()
  live.splice(live.indexOf(visual), 1)
  const original = createCharacterVisual(
    new Mesh(new BoxGeometry(0.4, 1.75, 0.3), new MeshStandardMaterial())
  )
  live.push(original)
  expect(original.snapshot().kind).toBe('original')
})
test('cycling pose follows pedals without changing pedestrian clips and restores walking', async () => {
  const { visual, source, motion, step } = await fixture()
  const clips = source.animations.map((c) => c.toJSON())
  const cycling = { phase: 0, steer: 0, lean: 0, pitch: 0 }
  visual.update({ ...motion, cycling }, 1 / 60)
  const foot = source
    .getObjectByName('foot_L')!
    .getWorldPosition(new Vector3())
  visual.update(
    { ...motion, cycling: { ...cycling, phase: Math.PI } },
    1 / 60
  )
  const next = source
    .getObjectByName('foot_L')!
    .getWorldPosition(new Vector3())
  expect(next.distanceTo(foot)).toBeGreaterThan(0.15)
  expect(next.toArray().every(Number.isFinite)).toBe(true)
  expect(source.animations.map((c) => c.toJSON())).toEqual(clips)
  step('walk', 90)
  expect(visual.snapshot().weights.walk).toBeGreaterThan(0.99)
})
