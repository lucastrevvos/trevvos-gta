import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import {
  AnimationClip,
  Bone,
  MeshStandardMaterial,
  SkinnedMesh,
  type AnimationClipJSON,
  type Object3D,
  type WebGLRenderer
} from 'three'
import { disposeCharacter } from '../../shared/avatarAsset'
import type { LocomotionSettings } from './characterVisual'

export const LAB_AVATAR = {
  url: '/models/trevvos-citizen.glb',
  humanUrl: '/models/human/casual-walker.glb',
  heightMeters: 1.75,
  license: '/models/LICENSE.txt'
} as const

async function fetchModel(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    signal,
    credentials: 'same-origin'
  })
  if (!response.ok) throw new Error('Personagem indisponível')
  return response.arrayBuffer()
}
export function parseLocomotion(
  value: unknown
): LocomotionSettings & { run: AnimationClip } {
  if (!value || typeof value !== 'object')
    throw new Error('Configuração de animação inválida')
  const data = value as Record<string, unknown>
  if (
    data.schema !== 1 ||
    data.sourceSHA256 !==
      '60f7fec2c35fc46b848d99da4c67f43213eea6d8464aa05ac683ffacf2a576d7' ||
    data.modelHeight !== 1.75 ||
    typeof data.walkStrideMeters !== 'number' ||
    !Number.isFinite(data.walkStrideMeters) ||
    data.walkStrideMeters < 0.5 ||
    data.walkStrideMeters > 2.5 ||
    typeof data.runStrideMeters !== 'number' ||
    !Number.isFinite(data.runStrideMeters) ||
    data.runStrideMeters < 1 ||
    data.runStrideMeters > 4 ||
    typeof data.walkPhaseOffset !== 'number' ||
    !Number.isFinite(data.walkPhaseOffset) ||
    data.walkPhaseOffset < 0 ||
    data.walkPhaseOffset >= 1 ||
    !data.run ||
    typeof data.run !== 'object'
  )
    throw new Error('Calibração de animação inválida')
  const run = AnimationClip.parse(data.run as AnimationClipJSON)
  if (
    run.name !== 'run' ||
    !run.validate() ||
    run.duration <= 0 ||
    !run.tracks.length
  )
    throw new Error('Clipe de corrida inválido')
  return {
    walkStrideMeters: data.walkStrideMeters,
    runStrideMeters: data.runStrideMeters,
    walkPhaseOffset: data.walkPhaseOffset,
    run
  }
}
export async function loadOriginalAvatar(signal: AbortSignal) {
  const gltf = await new GLTFLoader().parseAsync(
    await fetchModel(LAB_AVATAR.url, signal),
    ''
  )
  gltf.scene.userData.characterVariant = 'original'
  return gltf.scene
}
export async function loadLabAvatar(
  signal: AbortSignal,
  renderer: WebGLRenderer
): Promise<Object3D> {
  if (new URLSearchParams(window.location.search).get('avatar') === 'original')
    return loadOriginalAvatar(signal)
  const ktx = new KTX2Loader()
    .setTranscoderPath('/vendor/basis/')
    .setWorkerLimit(1)
    .detectSupport(renderer)
  try {
    const [data, motionResponse] = await Promise.all([
      fetchModel(LAB_AVATAR.humanUrl, signal),
      fetch('/models/human/locomotion.json', {
        signal,
        credentials: 'same-origin'
      })
    ])
    if (!motionResponse.ok) throw new Error('Animação indisponível')
    const settings = parseLocomotion(await motionResponse.json())
    signal.throwIfAborted()
    const gltf = await new GLTFLoader()
      .setKTX2Loader(ktx)
      .setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(data, '')
    if (signal.aborted) {
      disposeCharacter(gltf.scene)
      signal.throwIfAborted()
    }
    let skinned = false,
      textured = true
    const bones = new Set<string>()
    gltf.scene.traverse((object) => {
      if (object instanceof Bone) bones.add(object.name)
      if (object instanceof SkinnedMesh) {
        skinned = true
        for (const material of Array.isArray(object.material)
          ? object.material
          : [object.material])
          if (
            !(material instanceof MeshStandardMaterial) ||
            !material.map ||
            !material.normalMap ||
            !material.roughnessMap
          )
            textured = false
      }
    })
    if (
      !skinned ||
      !textured ||
      !settings.run.tracks.every(
        (track) =>
          bones.has(track.name.slice(0, track.name.lastIndexOf('.'))) &&
          /\.(position|quaternion|scale)$/.test(track.name) &&
          [...track.values].every(Number.isFinite)
      ) ||
      !['idle', 'walk'].every((name) =>
        gltf.animations.some((clip) => clip.name === name)
      )
    ) {
      disposeCharacter(gltf.scene)
      throw new Error('Modelo humano sem rig/clipes')
    }
    gltf.scene.animations = [
      ...gltf.animations.filter((clip) => ['idle', 'walk'].includes(clip.name)),
      settings.run
    ]
    gltf.scene.userData.locomotion = {
      walkStrideMeters: settings.walkStrideMeters,
      runStrideMeters: settings.runStrideMeters,
      walkPhaseOffset: settings.walkPhaseOffset
    }
    gltf.scene.userData.characterVariant = 'human'
    return gltf.scene
  } catch (error) {
    signal.throwIfAborted()
    const fallback = await loadOriginalAvatar(signal)
    fallback.userData.characterFallback =
      error instanceof Error ? error.message : 'asset unavailable'
    return fallback
  } finally {
    // Decode may finish after an abort; its scene is discarded above, never mounted.
    ktx.dispose()
  }
}
