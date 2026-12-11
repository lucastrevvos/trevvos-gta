import { Camera, DirectionalLight, HemisphereLight, Matrix4, Scene, WebGLRenderer, type Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { CustomLayerInterface, Map as LibreMap } from 'maplibre-gl'
import { CHARACTER_LAYER_ID, type CharacterCallbacks, type CharacterConfig, type CharacterGround } from './characterConfig'
import { characterMatrix, disposeCharacter, normalizeCharacter } from './characterModel'
import { createCharacterState, type CharacterState } from './characterMotion'
import { createCharacterAnimation } from './characterAnimation'

interface LayerDependencies {
  load: (signal: AbortSignal) => Promise<Object3D>
  renderer: (canvas: HTMLCanvasElement, context: WebGL2RenderingContext) => Pick<WebGLRenderer, 'autoClear' | 'resetState' | 'setViewport' | 'render' | 'dispose'>
}

export interface CharacterLayer extends CustomLayerInterface { updateCharacter: () => void }

export function createCharacterLayer(config: CharacterConfig, callbacks: CharacterCallbacks, dependencies?: LayerDependencies,
  state: CharacterState = createCharacterState(config)): CharacterLayer {
  const load = dependencies?.load ?? (async (signal: AbortSignal) => {
    const response = await fetch(config.modelUrl, { signal, credentials: 'same-origin' })
    if (!response.ok) throw new Error('Modelo indisponível')
    const bytes = await response.arrayBuffer()
    return (await new GLTFLoader().parseAsync(bytes, '')).scene
  })
  const makeRenderer = dependencies?.renderer ?? ((canvas, context) => new WebGLRenderer({ canvas, context, antialias: true }))
  const scene = new Scene()
  const camera = new Camera()
  const transform = new Matrix4()
  const abort = new AbortController()
  let renderer: ReturnType<LayerDependencies['renderer']> | undefined
  let map: LibreMap | undefined
  let model: Object3D | undefined
  let disposed = false
  let failed = false
  let ground: CharacterGround = { kind: 'pending', elevation: null }
  let animate: ReturnType<typeof createCharacterAnimation> | undefined

  function fail() {
    if (disposed || failed) return
    failed = true
    callbacks.onCharacterStatus?.('error')
  }
  function updateGround() {
    if (disposed || !map) return
    const terrain = map.getTerrain()
    const elevation = terrain ? map.queryTerrainElevation([state.longitude, state.latitude]) : 0
    const next: CharacterGround = elevation === null || !Number.isFinite(elevation) ?
      { kind: 'pending', elevation: null } : { kind: terrain ? 'terrain' : 'flat', elevation }
    if (model) model.visible = next.kind !== 'pending'
    if (next.elevation !== null) transform.copy(characterMatrix({ ...config, ...state }, next.elevation))
    if (next.kind !== ground.kind || next.elevation !== ground.elevation) {
      ground = next
      callbacks.onCharacterGround?.(next)
      map.triggerRepaint()
    }
  }
  function dispose() {
    if (disposed) return
    disposed = true
    abort.abort()
    map?.off('terrain', updateGround)
    map?.off('idle', updateGround)
    if (model) disposeCharacter(model)
    scene.clear()
    renderer?.dispose()
  }

  return {
    id: CHARACTER_LAYER_ID,
    type: 'custom',
    renderingMode: '3d',
    updateCharacter() {
      if (disposed || failed) return
      updateGround()
      animate?.(state)
      map?.triggerRepaint()
    },
    onAdd(owner, gl) {
      map = owner
      try {
        renderer = makeRenderer(owner.getCanvas(), gl)
        renderer.autoClear = false
        scene.add(new HemisphereLight('#d9e6ed', '#253245', 1.7))
        const key = new DirectionalLight('#ffe5b1', 2.2)
        key.position.set(-3, 5, 4)
        scene.add(key)
        owner.on('terrain', updateGround)
        owner.on('idle', updateGround)
        void load(abort.signal).then((loaded) => {
          if (disposed || failed) { disposeCharacter(loaded); return }
          try {
            model = normalizeCharacter(loaded, config.heightMeters)
            animate = createCharacterAnimation(model)
            animate(state)
            scene.add(model)
            updateGround()
            callbacks.onCharacterStatus?.('ready')
            owner.triggerRepaint()
          } catch {
            disposeCharacter(loaded)
            fail()
          }
        }).catch(() => { if (!abort.signal.aborted) fail() })
      } catch { fail() }
    },
    render(gl, options) {
      if (disposed || failed || !renderer || !model || !model.visible) return
      const framebuffer = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
      const viewport = gl.getParameter(gl.VIEWPORT) as Int32Array | null
      if (!viewport) { fail(); return }
      try {
        camera.projectionMatrix.fromArray(options.defaultProjectionData.mainMatrix).multiply(transform)
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
        renderer.resetState()
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
        renderer.setViewport(viewport[0], viewport[1], viewport[2], viewport[3])
        renderer.render(scene, camera)
      } catch { fail() }
      finally {
        renderer.resetState()
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
        gl.viewport(viewport[0], viewport[1], viewport[2], viewport[3])
      }
    },
    onRemove: dispose,
  }
}
