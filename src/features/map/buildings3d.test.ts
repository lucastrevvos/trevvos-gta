import { expect, test } from 'vitest'
import { resolveBuildingHeight } from './buildings3d'
import { createTerrainSource, renderProfile } from './terrain'

test.each([
  [{ render_height: 28, render_min_height: 4 }, { height: 28, base: 4, estimatedLocally: false }],
  [{ render_height: '12.5', render_min_height: 0 }, { height: 12.5, base: 0, estimatedLocally: false }],
  [{ render_height: 12, render_min_height: 0, min_height: 9 }, { height: 12, base: 0, estimatedLocally: false }],
  [{ height: 18, min_height: 3 }, { height: 18, base: 3, estimatedLocally: false }],
  [{ render_height: -2, render_min_height: -1 }, { height: 6, base: 0, estimatedLocally: true }],
  [{ render_height: 'unknown' }, { height: 6, base: 0, estimatedLocally: true }],
  [{ render_height: 10, render_min_height: 50 }, { height: 10, base: 10, estimatedLocally: false }],
  [{}, { height: 6, base: 0, estimatedLocally: true }],
])('resolve altura/base sem tratar uma estimativa como medição: %o', (properties, expected) => {
  expect(resolveBuildingHeight(properties)).toEqual(expected)
})

test('perfil móvel limita pixels, cache e inclinação; relevo tem resolução limitada', () => {
  expect(renderProfile(390, 3, true)).toMatchObject({ pixelRatio: 1.25, maxPitch: 50, maxTileCacheSize: 64 })
  expect(renderProfile(1280, 3, false)).toMatchObject({ pixelRatio: 2, maxPitch: 60, maxTileCacheSize: 128 })
  expect(createTerrainSource()).toMatchObject({ type: 'raster-dem', encoding: 'terrarium', maxzoom: 12, tileSize: 256 })
})
