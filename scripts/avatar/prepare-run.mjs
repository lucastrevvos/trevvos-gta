// Original Trevvos run-cycle authoring (MIT). No mocap or third-party run clip.
// Node 24, Three.js already installed. Model/idle/walk remain tevy CC0.
import {
  AnimationClip,
  AnimationMixer,
  Bone,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
  VectorKeyframeTrack
} from 'three'
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { loadSource } from './load-source.mjs'
import {
  normalizeCharacter,
  disposeCharacter
} from '../../src/shared/avatarAsset.ts'

const sha = createHash('sha256')
  .update(await readFile('public/models/human/casual-walker.glb'))
  .digest('hex')
if (sha !== '60f7fec2c35fc46b848d99da4c67f43213eea6d8464aa05ac683ffacf2a576d7')
  throw new Error(
    'Unexpected source GLB; review provenance before regenerating'
  )
const scene = await loadSource(),
  model = normalizeCharacter(scene, 1.75),
  mixer = new AnimationMixer(scene)
const bone = (name) => {
  const result = scene.getObjectByName(name)
  if (!(result instanceof Bone)) throw new Error(`Missing rig bone ${name}`)
  return result
}
const world = (object) => object.getWorldPosition(new Vector3())
const qWorld = (object) => object.getWorldQuaternion(new Quaternion())
const walk = scene.animations.find((clip) => clip.name === 'walk')
if (!walk) throw new Error('Source walk missing')
mixer.clipAction(walk).play()
const samples = []
for (let i = 0; i < 120; i++) {
  mixer.setTime((i / 120) * walk.duration)
  model.updateMatrixWorld(true)
  samples.push(world(bone('foot_L')))
}
const minY = Math.min(...samples.map((point) => point.y)),
  velocities = []
for (let i = 1; i < samples.length; i++) {
  const a = samples[i - 1],
    b = samples[i],
    velocity = -(b.z - a.z) / (walk.duration / 120)
  if (a.y < minY + 0.005 && b.y < minY + 0.005 && velocity > 0.1)
    velocities.push(velocity)
}
velocities.sort((a, b) => a - b)
const nominalWalkSpeed = velocities[Math.floor(velocities.length / 2)]
if (!Number.isFinite(nominalWalkSpeed))
  throw new Error('Walk contact calibration failed')
mixer.stopAllAction()
mixer.clipAction(scene.animations.find((clip) => clip.name === 'idle')).play()
mixer.setTime(0)
model.updateMatrixWorld(true)
const bones = []
scene.traverse((object) => {
  if (object instanceof Bone) bones.push(object)
})
const pose = bones.map((object) => ({
  object,
  position: object.position.clone(),
  rotation: object.quaternion.clone(),
  scale: object.scale.clone()
}))
const footBases = ['L', 'R'].map((side) => ({
  foot: qWorld(bone(`foot_${side}`)),
  point: world(bone(`foot_${side}`))
}))
const hips = bone('hips'),
  hipsBase = hips.position.clone(),
  unit = model.scale.x
function setWorldRotation(object, rotation) {
  object.quaternion.copy(qWorld(object.parent).invert().multiply(rotation))
  object.updateWorldMatrix(false, true)
}
function aim(object, child, direction) {
  const current = world(child).sub(world(object)).normalize()
  setWorldRotation(
    object,
    new Quaternion()
      .setFromUnitVectors(current, direction.clone().normalize())
      .multiply(qWorld(object))
  )
}
function legIK(side, target) {
  const thigh = bone(`thigh_${side}`),
    calf = bone(`calf_${side}`),
    foot = bone(`foot_${side}`)
  const hip = world(thigh),
    knee = world(calf),
    ankle = world(foot),
    a = hip.distanceTo(knee),
    b = knee.distanceTo(ankle)
  const delta = target.clone().sub(hip),
    distance = Math.min(
      a + b - 0.0001,
      Math.max(Math.abs(a - b) + 0.0001, delta.length())
    ),
    direction = delta.normalize()
  const pole = new Vector3(0, 0, 1)
    .addScaledVector(direction, -direction.z)
    .normalize()
  const cosine = (a * a + distance * distance - b * b) / (2 * a * distance)
  const goal = hip
    .clone()
    .addScaledVector(direction, a * cosine)
    .addScaledVector(pole, a * Math.sqrt(Math.max(0, 1 - cosine * cosine)))
  aim(thigh, calf, goal.sub(hip))
  aim(calf, foot, target.clone().sub(world(calf)))
}
function smooth(t) {
  return t * t * (3 - 2 * t)
}
const duration = 2 / 3,
  frames = 49,
  times = [],
  values = new Map(
    bones.map((object) => [object.name, { q: [], p: [], s: [] }])
  )
for (let i = 0; i < frames; i++) {
  const phase = i === frames - 1 ? 0 : i / (frames - 1),
    cycle = phase * Math.PI * 2
  times.push((i / (frames - 1)) * duration)
  for (const p of pose) {
    p.object.position.copy(p.position)
    p.object.quaternion.copy(p.rotation)
    p.object.scale.copy(p.scale)
  }
  const half = phase % 0.5
  const bounce =
    half < 0.23
      ? -0.015 * Math.sin((half / 0.23) * Math.PI)
      : 0.04 * Math.sin(((half - 0.23) / 0.27) * Math.PI)
  hips.position.y = hipsBase.y + (-0.045 + bounce) / unit
  model.updateMatrixWorld(true)
  setWorldRotation(
    hips,
    new Quaternion()
      .setFromAxisAngle(new Vector3(1, 0, 0), 0.08)
      .multiply(qWorld(hips))
  )
  const chest = bone('chest')
  setWorldRotation(
    chest,
    new Quaternion()
      .setFromAxisAngle(new Vector3(0, 1, 0), Math.sin(cycle) * 0.06)
      .multiply(qWorld(chest))
  )
  for (let leg = 0; leg < 2; leg++) {
    const side = leg === 0 ? 'L' : 'R',
      p = (phase + leg * 0.5) % 1,
      base = footBases[leg]
    let z, y, pitch
    if (p < 0.23) {
      z = 0.2 - 3 * p
      const push = smooth(Math.max(0, (p - 0.17) / 0.06))
      y = base.point.y + push * 0.14
      pitch = p < 0.04 ? -0.1 * (1 - p / 0.04) : push * 0.4
    } else {
      const t = (p - 0.23) / 0.77,
        u = 1 - t
      z =
        u ** 3 * -0.49 +
        3 * u * u * t * -0.7 +
        3 * u * t * t * 0.45 +
        t ** 3 * 0.2
      y =
        u ** 3 * (base.point.y + 0.14) +
        3 * u * u * t * 0.65 +
        3 * u * t * t * 0.6 +
        t ** 3 * base.point.y
      pitch = 0.35 * Math.sin(t * Math.PI) - 0.1 * t
    }
    legIK(side, new Vector3(base.point.x, y, base.point.z + z))
    setWorldRotation(
      bone(`foot_${side}`),
      new Quaternion()
        .setFromAxisAngle(new Vector3(1, 0, 0), pitch)
        .multiply(base.foot)
    )
    const sign = leg === 0 ? -1 : 1,
      swing = sign * Math.cos(cycle) * 0.66
    const upper = bone(`upperarm_${side}`),
      forearm = bone(`forearm_${side}`),
      hand = bone(`hand_${side}`)
    aim(
      upper,
      forearm,
      new Vector3(leg === 0 ? 0.05 : -0.05, -Math.cos(swing), Math.sin(swing))
    )
    const flex = swing + 1.4
    aim(forearm, hand, new Vector3(0, -Math.cos(flex), Math.sin(flex)))
  }
  model.updateMatrixWorld(true)
  for (const object of bones) {
    const data = values.get(object.name),
      quaternion = object.quaternion.clone()
    if (
      data.q.length &&
      quaternion.dot(new Quaternion().fromArray(data.q, data.q.length - 4)) < 0
    )
      quaternion.set(-quaternion.x, -quaternion.y, -quaternion.z, -quaternion.w)
    data.q.push(...quaternion.toArray())
    data.p.push(...object.position.toArray())
    data.s.push(...object.scale.toArray())
  }
}
const tracks = bones.flatMap((object) => {
  const data = values.get(object.name)
  return [
    new QuaternionKeyframeTrack(`${object.name}.quaternion`, times, data.q),
    new VectorKeyframeTrack(`${object.name}.position`, times, data.p),
    new VectorKeyframeTrack(`${object.name}.scale`, times, data.s)
  ]
})
const run = new AnimationClip('run', duration, tracks).optimize()
run.uuid = '8af1c39f-b8a3-4265-910a-6ec2f4542870'
for (const track of run.tracks)
  for (let i = 0; i < track.values.length; i++)
    track.values[i] = Math.round(track.values[i] * 1e6) / 1e6
const output =
  JSON.stringify({
    schema: 1,
    sourceSHA256: sha,
    modelHeight: 1.75,
    walkStrideMeters: Number((nominalWalkSpeed * walk.duration).toFixed(6)),
    walkPhaseOffset: 0,
    runStrideMeters: 3,
    runLicense: 'MIT',
    run: AnimationClip.toJSON(run)
  }) + '\n'
const file = 'public/models/human/locomotion.json'
if (process.argv.includes('--check')) {
  if ((await readFile(file, 'utf8')) !== output)
    throw new Error('Run/calibration differs; regenerate intentionally')
} else await writeFile(file, output)
console.log(
  JSON.stringify({
    sourceBytes: 1789516,
    bones: bones.length,
    runTracks: run.tracks.length,
    runDuration: run.duration,
    walkStrideMeters: nominalWalkSpeed * walk.duration,
    animationBytes: Buffer.byteLength(output)
  })
)
mixer.stopAllAction()
mixer.uncacheRoot(scene)
disposeCharacter(model)
