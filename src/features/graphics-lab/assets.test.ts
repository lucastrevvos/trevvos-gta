import { readFile } from 'node:fs/promises'
import { SkinnedMesh, type WebGLRenderer } from 'three'
import { afterEach, expect, test, vi } from 'vitest'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { loadSource } from '../../../scripts/avatar/load-source.mjs'
import { disposeCharacter } from '../../shared/avatarAsset'
import { loadLabAvatar, parseLocomotion } from './assets'

const renderer = {
  extensions: { has: () => false }
} as unknown as WebGLRenderer
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  window.history.replaceState({}, '', '/')
})
async function data() {
  return JSON.parse(
    await readFile('public/models/human/locomotion.json', 'utf8')
  )
}
async function original() {
  const bytes = await readFile('public/models/trevvos-citizen.glb')
  const copy = new ArrayBuffer(bytes.length)
  new Uint8Array(copy).set(bytes)
  return copy
}
function modelResponse(bytes: ArrayBuffer) {
  const response = new Response()
  response.arrayBuffer = async () => bytes
  return response
}
test('calibração exige a versão auditada, valores finitos e corrida válida', async () => {
  const valid = await data()
  expect(parseLocomotion(valid).run.name).toBe('run')
  for (const change of [
    { walkStrideMeters: NaN },
    { runStrideMeters: 0 },
    { walkPhaseOffset: 2 },
    { sourceSHA256: 'other model' },
    { run: { ...valid.run, name: 'root-motion' } }
  ])
    expect(() => parseLocomotion({ ...valid, ...change })).toThrow()
})
test('humano indisponível carrega o GLB original e registra fallback sem rede externa', async () => {
  const bytes = await original()
  const fetch = vi.fn(async (url: string) =>
    url.includes('locomotion.json')
      ? new Response(JSON.stringify(await data()))
      : url.includes('/human/')
        ? new Response('', { status: 404 })
        : modelResponse(bytes)
  )
  vi.stubGlobal('fetch', fetch)
  const model = await loadLabAvatar(new AbortController().signal, renderer)
  expect(model.userData.characterVariant).toBe('original')
  expect(model.userData.characterFallback).toBeTruthy()
  expect(fetch.mock.calls.map((call) => call[0])).toContain(
    '/models/trevvos-citizen.glb'
  )
  disposeCharacter(model)
})
test('ambos os modelos indisponíveis propagam erro recuperável', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('', { status: 404 }))
  )
  await expect(
    loadLabAvatar(new AbortController().signal, renderer)
  ).rejects.toThrow()
})
test('abort durante decode descarta resposta tardia e não inicia fallback', async () => {
  const scene = await loadSource(),
    abort = new AbortController()
  const mesh = scene.getObjectByProperty('isSkinnedMesh', true)
  if (!(mesh instanceof SkinnedMesh)) throw new Error('Missing real skin')
  const release = vi.spyOn(mesh.geometry, 'dispose')
  let resolve!: (value: GLTF) => void
  const parse = vi.spyOn(GLTFLoader.prototype, 'parseAsync').mockImplementation(
    () =>
      new Promise((accept) => {
        resolve = accept
      })
  )
  const fetch = vi.fn(async (url: string) =>
    url.includes('locomotion.json')
      ? new Response(JSON.stringify(await data()))
      : new Response(new ArrayBuffer(8))
  )
  vi.stubGlobal('fetch', fetch)
  const pending = loadLabAvatar(abort.signal, renderer)
  await vi.waitFor(() => expect(parse).toHaveBeenCalledOnce())
  abort.abort()
  resolve({ scene, animations: scene.animations } as unknown as GLTF)
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  expect(release).toHaveBeenCalledOnce()
  expect(
    fetch.mock.calls.some((call) => call[0].endsWith('trevvos-citizen.glb'))
  ).toBe(false)
})
test('comparação original evita carregar humano e decoder', async () => {
  window.history.replaceState({}, '', '/graphics-lab?avatar=original')
  const bytes = await original(),
    fetch = vi.fn(async () => modelResponse(bytes))
  vi.stubGlobal('fetch', fetch)
  const model = await loadLabAvatar(new AbortController().signal, renderer)
  expect(model.userData.characterVariant).toBe('original')
  expect(fetch).toHaveBeenCalledOnce()
  disposeCharacter(model)
})
