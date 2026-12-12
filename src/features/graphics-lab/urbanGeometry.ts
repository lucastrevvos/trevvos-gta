import {
  BoxGeometry,
  BufferGeometry,
  ExtrudeGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Path,
  Quaternion,
  Shape,
  Vector3
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Bake static decoration by material, rather than hundreds of individual draw calls.
export class UrbanBatch {
  private parts = new Map<MeshStandardMaterial, BufferGeometry[]>()
  add(
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
    x = 0,
    y = 0,
    z = 0,
    yaw = 0
  ) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry
    if (flat !== geometry) geometry.dispose()
    flat.applyMatrix4(
      new Matrix4().compose(
        new Vector3(x, y, z),
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw),
        new Vector3(1, 1, 1)
      )
    )
    const parts = this.parts.get(material) ?? []
    parts.push(flat)
    this.parts.set(material, parts)
  }
  box(
    material: MeshStandardMaterial,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    yaw = 0
  ) {
    this.add(new BoxGeometry(width, height, depth), material, x, y, z, yaw)
  }
  finish(parent: Group, name: string) {
    for (const [material, parts] of this.parts) {
      const merged = mergeGeometries(parts)
      for (const part of parts) part.dispose()
      if (!merged) throw new Error('Geometria urbana incompatível')
      const mesh = new Mesh(merged, material)
      mesh.name = name
      mesh.castShadow = mesh.receiveShadow = true
      parent.add(mesh)
    }
    this.parts.clear()
  }
}

export function bakeUrbanGroup(group: Group) {
  group.updateMatrixWorld(true)
  const inverse = group.matrixWorld.clone().invert(),
    batch = new UrbanBatch()
  group.traverse((object) => {
    if (
      !(object instanceof Mesh) ||
      !(object.material instanceof MeshStandardMaterial)
    )
      return
    batch.add(
      object.geometry
        .clone()
        .applyMatrix4(
          new Matrix4().multiplyMatrices(inverse, object.matrixWorld)
        ),
      object.material
    )
    object.geometry.dispose()
  })
  group.clear()
  batch.finish(group, 'Arquitetura original · batch estático por material')
  return group
}

function archPath(width: number, height: number, inset = 0) {
  const radius = width / 2 - inset,
    bottom = inset,
    spring = height - width / 2
  const path = new Shape()
  path.moveTo(-radius, bottom)
  path.lineTo(radius, bottom)
  path.lineTo(radius, spring)
  path.absarc(0, spring, radius, 0, Math.PI, false)
  path.lineTo(-radius, bottom)
  return path
}
export function archGeometry(width: number, height: number, border = 0) {
  const shape = archPath(width, height)
  if (border)
    shape.holes.push(new Path(archPath(width, height, border).getPoints(16)))
  return new ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: false,
    curveSegments: 8
  })
}
export function archedOpening(
  batch: UrbanBatch,
  x: number,
  bottom: number,
  z: number,
  width: number,
  height: number,
  trim: MeshStandardMaterial,
  dark: MeshStandardMaterial
) {
  batch.add(archGeometry(width, height), dark, x, bottom, z)
  batch.add(
    archGeometry(width + 0.32, height + 0.2, 0.17),
    trim,
    x,
    bottom - 0.08,
    z + 0.05
  )
  batch.box(trim, x, bottom + height * 0.43, z + 0.2, 0.065, height * 0.8, 0.07)
  batch.box(trim, x, bottom + height * 0.42, z + 0.2, width, 0.08, 0.07)
}
