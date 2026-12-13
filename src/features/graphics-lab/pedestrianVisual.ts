import {
  Color,
  DynamicDrawUsage,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  RGBADepthPacking,
  Sphere,
  Vector3,
  type Object3D,
  type PerspectiveCamera
} from 'three'
import { createCharacterAnimation } from '../../shared/avatarAnimation'
import { disposeCharacter } from '../../shared/avatarAsset'
import type { Pedestrian } from './pedestrians'

const MAX = 24
const shirts = [
  '#b95745',
  '#386c85',
  '#7a668c',
  '#c29953',
  '#70966c',
  '#b3afa0'
]
const trousers = ['#2a394e', '#404343', '#585045', '#283340']
const skins = ['#cb9b79', '#a87351', '#795542', '#d6b295']
function fading(material: MeshStandardMaterial | MeshDepthMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float npcFade; varying float vNpcFade;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvNpcFade = npcFade;'
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vNpcFade;'
      )
      .replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\nif (vNpcFade < 0.999 && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898,78.233))) * 43758.5453) > vNpcFade) discard;'
      )
  }
}
// Original MIT articulated humanoid, shared geometry/materials and 17 instanced
// part batches. No mixer/skeleton/texture per NPC; player rig remains independent.
export function createPedestrianVisual(template: Object3D) {
  const root = new Group()
  root.name = 'Pedestres · humanoide original MIT'
  const sources: Mesh[] = []
  template.traverse((object) => {
    if (
      object instanceof Mesh &&
      object.material instanceof MeshStandardMaterial
    )
      sources.push(object)
  })
  const batches = sources.map((source) => {
    const geometry = source.geometry.clone(),
      material = (source.material as MeshStandardMaterial).clone()
    if (['jacket', 'trousers', 'skin', 'hair'].includes(material.name))
      material.color.set('#ffffff')
    fading(material)
    const mesh = new InstancedMesh(geometry, material, MAX)
    mesh.name = source.name
    mesh.count = 0
    mesh.castShadow = mesh.receiveShadow = true
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    const fade = new InstancedBufferAttribute(
      new Float32Array(MAX),
      1
    ).setUsage(DynamicDrawUsage)
    geometry.setAttribute('npcFade', fade)
    const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
    fading(depth)
    mesh.customDepthMaterial = depth
    root.add(mesh)
    return {
      mesh,
      fade,
      depth,
      role: material.name,
      detail: ['eyes', 'pupils', 'trim'].includes(material.name)
    }
  })
  const rigs = Array.from({ length: MAX }, () => {
    const model = new Group(),
      clone = template.clone(true),
      parts: Mesh[] = []
    model.add(clone)
    clone.traverse((object) => {
      if (
        object instanceof Mesh &&
        object.material instanceof MeshStandardMaterial
      )
        parts.push(object)
    })
    return {
      model,
      parts,
      animate: createCharacterAnimation(model),
      body: model.getObjectByName('body'),
      id: '',
      distance: 0,
      x: 0,
      y: 0,
      z: 0,
      heading: 0
    }
  })
  const frustum = new Frustum(),
    projection = new Matrix4(),
    sphere = new Sphere(new Vector3(), 1.6),
    color = new Color()
  let visible = 0,
    rendered = 0,
    disposed = false,
    time = 0
  return {
    root,
    snapshot: () => {
      const arrays = new Set<ArrayBufferLike>()
      for (const { mesh } of batches) {
        for (const attribute of Object.values(mesh.geometry.attributes))
          arrays.add(attribute.array.buffer)
        if (mesh.geometry.index)
          arrays.add(mesh.geometry.index.array.buffer)
        arrays.add(mesh.instanceMatrix.array.buffer)
        if (mesh.instanceColor) arrays.add(mesh.instanceColor.array.buffer)
      }
      return {
        visible,
        rendered,
        bufferBytes: [...arrays].reduce(
          (sum, array) => sum + array.byteLength,
          0
        ),
        batches: batches.filter((b) => b.mesh.count > 0).length,
        capacity: MAX,
        mixers: 0
      }
    },
    update(
      agents: readonly Pedestrian[],
      camera: PerspectiveCamera,
      delta: number,
      profile: string
    ) {
      if (disposed) return
      time += Math.max(0, Math.min(0.25, delta))
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(
        projection.multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse
        )
      )
      const counts = batches.map(() => 0),
        alpha = -Math.expm1(-Math.max(0, Math.min(0.25, delta)) / 0.04)
      visible = 0
      rendered = 0
      agents.slice(0, MAX).forEach((agent, slot) => {
        const distance = Math.hypot(
          agent.x - camera.position.x,
          agent.z - camera.position.z
        )
        sphere.center.set(agent.x, agent.y + 0.9, agent.z)
        if (distance > 95 || agent.fade <= 0) return
        // Do not remove shadow casters just because they leave the main view.
        // The batch is culled independently by each native render/shadow camera.
        if (frustum.intersectsSphere(sphere)) visible++
        rendered++
        const rig = rigs[slot]
        if (rig.id !== agent.id) {
          rig.id = agent.id
          rig.x = agent.x
          rig.y = agent.y
          rig.z = agent.z
          rig.heading = agent.heading
          rig.distance = agent.distance
        }
        rig.x += (agent.x - rig.x) * alpha
        rig.z += (agent.z - rig.z) * alpha
        rig.y += (agent.y - rig.y) * alpha
        rig.distance += (agent.distance - rig.distance) * alpha
        rig.heading +=
          Math.atan2(
            Math.sin(agent.heading - rig.heading),
            Math.cos(agent.heading - rig.heading)
          ) * -Math.expm1(-delta / 0.12)
        rig.model.position.set(rig.x, rig.y, rig.z)
        rig.model.scale.set(
          (agent.height / 1.75) * agent.width,
          agent.height / 1.75,
          (agent.height / 1.75) * agent.width
        )
        rig.model.rotation.y = Math.PI - rig.heading
        rig.animate({
          animation: agent.speed > 0.05 ? 'walk' : 'idle',
          distanceMeters: rig.distance
        })
        if (rig.body)
          rig.body.position.y =
            agent.speed < 0.05
              ? Math.sin(time * 1.7 + agent.variant) * 0.005
              : 0
        rig.model.updateMatrixWorld(true)
        const fade =
          agent.fade * Math.max(0, Math.min(1, (95 - distance) / 15))
        batches.forEach((batch, i) => {
          if (batch.detail && distance > 35) return
          const index = counts[i]++
          batch.mesh.setMatrixAt(index, rig.parts[i].matrixWorld)
          const name = batch.role
          color.set(
            name === 'jacket'
              ? shirts[agent.variant]
              : name === 'trousers'
                ? trousers[agent.variant % trousers.length]
                : name === 'skin'
                  ? skins[agent.variant % skins.length]
                  : name === 'hair'
                    ? ['#282323', '#564030', '#77716a'][agent.variant % 3]
                    : '#ffffff'
          )
          batch.mesh.setColorAt(index, color)
          batch.fade.setX(index, fade)
        })
      })
      batches.forEach((batch, i) => {
        batch.mesh.count = counts[i]
        batch.mesh.instanceMatrix.needsUpdate = true
        if (batch.mesh.instanceColor)
          batch.mesh.instanceColor.needsUpdate = true
        batch.fade.needsUpdate = true
        batch.mesh.castShadow = profile !== 'low'
        batch.mesh.computeBoundingSphere()
      })
    },
    dispose() {
      if (disposed) return
      disposed = true
      batches.forEach((b) => b.depth.dispose())
      disposeCharacter(root)
      disposeCharacter(template)
      rigs.length = 0
    }
  }
}
