import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coastMask, contains } from './coast-topology.mjs'
const frame = [-10, -10, 10, 10]
test('directed coast partitions a clipping domain without inventing a closing coast', () => {
  const mask = coastMask(
    [
      [
        [0, -12],
        [0, 0],
        [0, 12]
      ]
    ],
    frame
  )
  assert.ok(contains(mask.land, [2, 0]))
  assert.ok(contains(mask.water, [-2, 0]))
  assert.ok(!contains(mask.land, [-2, 0]))
  assert.equal(mask.unknown.length, 0)
})
test('missing interior coastline context fails closed; no snapping across gaps', () => {
  assert.throws(() =>
    coastMask(
      [
        [
          [0, -12],
          [0, 1]
        ]
      ],
      frame
    )
  )
  assert.throws(() =>
    coastMask(
      [
        [
          [0, -12],
          [0, 0]
        ],
        [
          [0, 0.0001],
          [0, 12]
        ]
      ],
      frame
    )
  )
  const empty = coastMask([], frame)
  assert.ok(contains(empty.unknown, [0, 0]))
  assert.equal(empty.land.length, 0)
  assert.ok(
    contains(
      coastMask([], frame, [{ point: [0, 0], kind: 'land' }]).unknown,
      [0, 0]
    )
  )
})
test('closed islands remain land, with a real hole in surrounding water', () => {
  const island = [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1]
    ],
    m = coastMask([island], frame, [{ point: [-5, -5], kind: 'water' }])
  assert.ok(contains(m.land, [0, 0]))
  assert.ok(!contains(m.water, [0, 0]))
  assert.ok(contains(m.water, [5, 5]))
})
