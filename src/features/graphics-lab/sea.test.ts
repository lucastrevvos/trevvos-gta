import { test, expect } from 'vitest'
import { createSea } from './sea'
import { createEnvironment, readEnvironment } from './environment'
test('one sea material, bounded geometry, smooth environmental uniforms and idempotent disposal', () => {
  const sea = createSea(
    {
      land: [],
      unknown: [],
      water: [
        [
          [
            [0, 0],
            [10, 0],
            [10, 10],
            [0, 10],
            [0, 0]
          ]
        ]
      ],
      coast: []
    },
    13.496
  )
  let disposed = 0
  sea.material.addEventListener('dispose', () => disposed++)
  const geometry = sea.root.children[0]
  const before = sea.material.uniforms.time.value
  sea.update(
    readEnvironment(createEnvironment({ hour: 14 })),
    1 / 60,
    'balanced'
  )
  expect(sea.material.uniforms.time.value).toBeGreaterThan(before)
  sea.update(
    readEnvironment(createEnvironment({ hour: 22, weather: 'rain' })),
    1 / 60,
    'low'
  )
  expect(sea.material.uniforms.day.value).toBeLessThan(0.01)
  expect(sea.material.uniforms.rain.value).toBe(1)
  expect(sea.root.children[0]).toBe(geometry)
  sea.setMotion(false)
  const time = sea.material.uniforms.time.value
  sea.update(
    readEnvironment(createEnvironment({ hour: 14 })),
    1 / 60,
    'low'
  )
  expect(sea.material.uniforms.time.value).toBe(time)
  expect(sea.material.uniforms.amount.value).toBe(0)
  expect(sea.bytes).toBeLessThan(200000)
  sea.dispose()
  sea.dispose()
  expect(disposed).toBe(1)
})
