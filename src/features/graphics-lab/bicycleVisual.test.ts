import { Box3, Mesh, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { createBicycleVisual } from './bicycleVisual'
import { createBicycle, BICYCLE_CONFIG } from './bicycle'
import { disposeCharacter } from '../../shared/avatarAsset'

test('original bicycle has metric dimensions within its collision envelope, bounded geometry and disposes', () => {
  const visual = createBicycleVisual(),
    bike = createBicycle({ x: 0, z: 0 }, () => 0)
  visual.update(bike, false)
  visual.model.updateMatrixWorld(true)
  const size = new Box3().setFromObject(visual.model).getSize(new Vector3())
  expect(size.z).toBeGreaterThan(1.8)
  expect(size.z).toBeLessThan(2.1)
  expect(size.x).toBeGreaterThan(0.6)
  expect(size.y).toBeGreaterThan(1)
  expect(visual.model.userData.license).toBe('MIT')
  let triangles = 0,
    maxRadius = 0,
    disposed = 0
  visual.model.traverse((o) => {
    if (o instanceof Mesh) {
      const p = o.geometry.attributes.position
      for (let i = 0; i < p.count; i++) {
        const v = o.localToWorld(
          new Vector3(p.getX(i), p.getY(i), p.getZ(i))
        )
        maxRadius = Math.max(maxRadius, Math.hypot(v.x, v.z))
        expect(v.toArray().every(Number.isFinite)).toBe(true)
      }
      triangles += (o.geometry.index?.count ?? p.count) / 3
      o.geometry.addEventListener('dispose', () => disposed++)
    }
  })
  expect(maxRadius).toBeLessThan(BICYCLE_CONFIG.radius)
  expect(triangles).toBeLessThan(10000)
  bike.wheelAngle = 0.2
  bike.pedalPhase = 0.2
  visual.update(bike, true)
  visual.model.traverse((o) => {
    if (o.name.startsWith('Roda') || o.name.startsWith('Pedivela'))
      expect(o.parent!.rotation.x).toBeCloseTo(-0.2)
  })
  disposeCharacter(visual.model)
  expect(disposed).toBeGreaterThan(3)
})
