import {createCityFleet} from '../city/cityMobility'
import {createCarVisual} from '../praca-v2/carVisual'
import { createSea } from './sea'
import type { CoastalDomain } from './coast'
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  Mesh,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Object3D
} from 'three'
import { LAB_AVATAR, loadLabAvatar, loadOriginalAvatar } from './assets'
import { Sky } from 'three/addons/objects/Sky.js'
import { disposeCharacter } from '../../shared/avatarAsset'
import {
  createCharacterVisual,
  type CharacterVisual,
  type VisualDiagnostics
} from './characterVisual'
import { loadLabData, type LabData } from './geography'
import { createWorld, type LabWorld } from './world'
import { createPlayer, nearestEntity, type PlayerState } from './player'
import { attachLabInput, type Orbit } from './input'
import { createThirdPersonCamera } from './camera'
import { createGameLoop, type FrameMetrics } from './gameLoop'
import { referenceView } from './referenceViews'
import { catalogData, loadCatalog, loadCoastalDomain } from './regionData'
import { createStreamingWorld } from './streamedWorld'
import type { StreamingSnapshot } from './streaming'
import {
  createMobility,
  pauseMobility,
  toggleTransport,
  updateMobility
} from './mobility'
import { createBicycleVisual } from './bicycleVisual'
import { blocked } from './physics'
import { BICYCLE_CONFIG } from './bicycle'
import {
  createEnvironment,
  setEnvironment,
  tickEnvironment,
  readEnvironment,
  type EnvironmentSnapshot,
  type EnvironmentCommand,
  type Weather
} from './environment'
import { createEnvironmentVisual } from './environmentVisual'
import { createSoundscape, type SoundSnapshot } from './soundscape'
import { loadedSoundAnchors, type SoundSettings } from './soundModel'
import {
  createPedestrianSession,
  type PedestrianCommand,
  type PedestrianDiagnostics
} from './pedestrianSession'

export type GraphicsProfile = 'balanced' | 'low' | 'high'
export interface LabSnapshot {
  pedestrians?: PedestrianDiagnostics
  pedestriansUnavailable?: boolean
  sea?: { motion: boolean; bytes: number }
  audio?: SoundSnapshot
  environment?: EnvironmentSnapshot & {
    drops: number
    localLights: number
    reference: boolean
    cpuMs: number
  }
  transport?: {
    mode: 'foot' | 'bicycle' | 'car'
    car?:{x:number;z:number;resident:boolean;distance:number}
    near: boolean
    message: string
    parked: { x: number; z: number }
    phase: number
    steering: number
  }
  streaming?: StreamingSnapshot
  optimization: {
    enabled: boolean
    lodNodes: number
    far: number
    transitions: number
  }
  avatar: VisualDiagnostics
  player: PlayerState
  geo: { longitude: number; latitude: number; altitude: number }
  nearest: string | null
  collisionName: string | null
  metrics: FrameMetrics & {
    calls: number
    triangles: number
    geometries: number
    textures: number
    heapBytes: number | null
    loadMs: number
    width: number
    height: number
    gpu: string
    physicsMs: number
    physicsP95Ms: number
    physicsSteps: number
    collisionCandidates: number
    surfaceCandidates: number
  }
}
export interface LabController {
  pedestrians?: (command: PedestrianCommand) => void
  retryPedestrians?: () => void
  seaMotion?: (value: boolean) => void
  audio?: (command: Partial<SoundSettings>) => void
  environment?: (command: EnvironmentCommand) => void
  interactTransport?: (kind?:'bicycle'|'car') => void
  retryRegions?: () => void
  focus: () => void
  profile: (value: GraphicsProfile) => void
  lighting: (enabled: boolean) => void
}
export interface LabCallbacks {
  status: (value: 'loading' | 'ready' | 'error') => void
  snapshot: (value: LabSnapshot) => void
  data: (data: LabData) => void
  controller: (value: LabController | null) => void
}
interface Dependencies {
  data: (signal: AbortSignal) => Promise<LabData>
  avatar: (
    signal: AbortSignal,
    renderer: WebGLRenderer
  ) => Promise<Object3D>
  renderer: () => WebGLRenderer
}
export function mountGraphicsLab(
  container: HTMLDivElement,
  callbacks: LabCallbacks,
  dependencies?: Partial<Dependencies>,
  city=false
) {
  const abort = new AbortController(),
    scene = new Scene(),
    camera = new PerspectiveCamera(58, 1, 0.1, 700)
  const started = performance.now()
  let disposed = false,
    renderer: WebGLRenderer | undefined,
    world: LabWorld | undefined,
    loop: ReturnType<typeof createGameLoop> | undefined
  let input: ReturnType<typeof attachLabInput> | undefined,
    observer: ResizeObserver | undefined
  let visual: CharacterVisual | undefined
  let environmentVisual:
    ReturnType<typeof createEnvironmentVisual> | undefined
  let sea: ReturnType<typeof createSea> | undefined
  let coastalDomain: CoastalDomain | null = null
  let sound: ReturnType<typeof createSoundscape> | undefined
  let pedestrians: ReturnType<typeof createPedestrianSession> | undefined
  let pedestriansLoading = false,
    pedestriansUnavailable = false,
    currentData: LabData | undefined
  const audioForward = new Vector3()
  const environmentParams = new URLSearchParams(window.location.search)
  const referenceEnvironment =
    environmentParams.get('environment') === 'reference'
  const environment = createEnvironment({
    hour: Number(environmentParams.get('hour') ?? '14'),
    rate: Number(environmentParams.get('rate') ?? '60'),
    paused:
      referenceEnvironment || environmentParams.get('clock') === 'paused',
    weather: (environmentParams.get('weather') ?? 'clear') as Weather
  })
  let environmentMs = 0
  let currentSnapshot: LabSnapshot | undefined
  function publishData(value: LabData) {
    currentData = value
    callbacks.data(value)
  }
  async function loadPedestrians() {
    if (pedestriansLoading || pedestrians || disposed || failed) return
    pedestriansLoading = true
    pedestriansUnavailable = false
    try {
      const template = await loadOriginalAvatar(abort.signal)
      if (disposed || failed) {
        disposeCharacter(template)
        return
      }
      pedestrians = createPedestrianSession(template)
      pedestrians.configure({
        enabled:
          environmentParams.get('pedestrians') === 'on' ||
          (!referenceEnvironment &&
            environmentParams.get('pedestrians') !== 'off')
      })
      scene.add(pedestrians.root)
    } catch {
      if (!abort.signal.aborted) pedestriansUnavailable = true
    } finally {
      pedestriansLoading = false
      if (currentSnapshot && !disposed && !failed)
        publishSnapshot({
          ...currentSnapshot,
          pedestrians: pedestrians?.snapshot(),
          pedestriansUnavailable
        })
    }
  }
  function environmentSnapshot() {
    const resources = environmentVisual?.snapshot()
    return {
      ...readEnvironment(environment),
      drops: resources?.drops ?? 0,
      localLights: resources?.localLights ?? 0,
      reference: referenceEnvironment,
      cpuMs: environmentMs
    }
  }
  function publishSnapshot(value: LabSnapshot) {
    currentSnapshot = value
    callbacks.snapshot(value)
  }
  let profile: GraphicsProfile = 'balanced',
    loadMs = 0,
    width = 1,
    height = 1,
    gpu = 'indisponível'
  let failed = false
  const view = referenceView(
    new URLSearchParams(window.location.search).get('view')
  )
  const orbit: Orbit = {
    yaw: view.yaw,
    pitch: view.pitch,
    distance: view.distance
  }
  const sun = new DirectionalLight('#fff0d1', 3.4)
  const hemisphere = new HemisphereLight('#d6eaf6', '#9e916f', 2.2)
  let sunlight = true
  const physicsTimes: number[] = []
  let collisionCandidates = 0,
    surfaceCandidates = 0
  function resize() {
    if (!renderer || disposed || failed) return
    width = container.clientWidth || window.innerWidth
    height = container.clientHeight || window.innerHeight
    renderer.setPixelRatio(
      Math.min(
        window.devicePixelRatio || 1,
        profile === 'low' ? 1 : profile === 'high' ? 2 : 1.5
      )
    )
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  function setProfile(next: GraphicsProfile) {
    if (!renderer || disposed) return
    profile = next
    renderer.shadowMap.enabled = next !== 'low' && sunlight
    if (next === 'low') {
      sun.shadow.map?.dispose()
      sun.shadow.map = null
    }
    loop?.resetMetrics()
    physicsTimes.length = 0
    const size = next === 'high' ? 2048 : 1024
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.map?.dispose()
      sun.shadow.map = null
      sun.shadow.mapSize.set(size, size)
    }
    scene.traverse((object) => {
      if (object instanceof Mesh)
        for (const material of Array.isArray(object.material)
          ? object.material
          : [object.material])
          material.needsUpdate = true
    })
    resize()
  }
  function fail() {
    if (disposed || failed) return
    failed = true
    world?.streaming?.dispose()
    abort.abort()
    loop?.dispose()
    input?.dispose()
    sea?.dispose()
    sound?.dispose()
    pedestrians?.dispose()
    observer?.disconnect()
    callbacks.status('error')
  }
  function setLighting(enabled: boolean) {
    sunlight = enabled
    sun.visible = enabled
    setProfile(profile)
  }
  function lost(event: Event) {
    event.preventDefault()
    fail()
  }
  async function start() {
    callbacks.status('loading')
    let avatar: Object3D | undefined
    try {
      const regional =
        !dependencies?.data &&
        new URLSearchParams(window.location.search).get('streaming') !==
          'off'
      const catalog = regional ? await loadCatalog(abort.signal) : undefined
      const data = catalog
        ? catalogData(catalog)
        : await (dependencies?.data ?? loadLabData)(abort.signal)
      if (disposed) return
      publishData(data)
      renderer = (
        dependencies?.renderer ??
        (() =>
          new WebGLRenderer({
            antialias: true,
            powerPreference: 'high-performance'
          }))
      )()
      renderer.outputColorSpace = SRGBColorSpace
      renderer.toneMapping = ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.02
      renderer.shadowMap.type = PCFSoftShadowMap
      renderer.info.autoReset = false
      const context = renderer.getContext(),
        extension = context.getExtension('WEBGL_debug_renderer_info')
      gpu = extension
        ? String(context.getParameter(extension.UNMASKED_RENDERER_WEBGL))
        : String(context.getParameter(context.RENDERER))
      renderer.domElement.tabIndex = 0
      renderer.domElement.setAttribute(
        'aria-label',
        'Cenário Graphics Lab em Florianópolis'
      )
      renderer.domElement.addEventListener('webglcontextlost', lost)
      container.append(renderer.domElement)
      scene.background = new Color('#b7d0dc')
      scene.fog = new FogExp2('#b7d0dc', 0.0017)
      scene.add(hemisphere)
      sun.position.set(-70, 110, 50)
      sun.castShadow = true
      sun.shadow.mapSize.set(1024, 1024)
      Object.assign(sun.shadow.camera, {
        left: -45,
        right: 45,
        top: 45,
        bottom: -45,
        near: 1,
        far: 240
      })
      sun.shadow.camera.updateProjectionMatrix()
      sun.shadow.bias = -0.00015
      sun.shadow.normalBias = 0.035
      scene.add(sun, sun.target)
      const sky = new Sky()
      sky.scale.setScalar(10000)
      sky.material.uniforms.sunPosition.value.copy(
        new Vector3(-70, 110, 50)
      )
      sky.material.uniforms.turbidity.value = 5
      sky.material.uniforms.rayleigh.value = 1.5
      scene.add(sky)
      sky.visible = referenceEnvironment
      if (catalog)
        world = await createStreamingWorld(
          catalog,
          abort.signal,
          view,
          publishData,
          new URLSearchParams(window.location.search).get(
            'optimization'
          ) !== 'off',
          city&&environmentParams.get('core')!=='off'
        )
      else
        world = createWorld(
          data,
          new URLSearchParams(window.location.search).get(
            'optimization'
          ) !== 'off'
        )
      scene.add(world.root)
      if (catalog?.dataset === 'coastal') {
        coastalDomain = await loadCoastalDomain(catalog, abort.signal)
        if (disposed || failed) return
        if (coastalDomain) {
          sea = createSea(coastalDomain, catalog.altitude)
          scene.add(sea.root)
        }
      }
      void loadPedestrians()
      sound = createSoundscape({
        anchors: () => {
          if (!world) return []
          const anchors = loadedSoundAnchors(world.places, world.surface)
          let best: { x: number; z: number } | undefined,
            minimum = 120
          for (const [a, b] of coastalDomain?.coast ?? []) {
            const dx = b[0] - a[0],
              dz = b[1] - a[1],
              t = Math.max(
                0,
                Math.min(
                  1,
                  ((camera.position.x - a[0]) * dx +
                    (camera.position.z - a[1]) * dz) /
                    (dx * dx + dz * dz || 1)
                )
              ),
              p = { x: a[0] + t * dx, z: a[1] + t * dz },
              distance = Math.hypot(
                p.x - camera.position.x,
                p.z - camera.position.z
              )
            // Landward sample must belong to a ready resident lease. No anchor
            // remains pinned after that lease leaves streaming residency.
            if (
              distance < minimum &&
              Number.isFinite(
                world.surface(
                  p.x + dz / (Math.hypot(dx, dz) || 1),
                  p.z - dx / (Math.hypot(dx, dz) || 1)
                )
              )
            ) {
              minimum = distance
              best = p
            }
          }
          if (best)
            anchors.push({
              id: 'coast/resident',
              area: 'coast',
              ...best,
              y: -catalog!.altitude + 1
            })
          return anchors
        },
        changed: () => {
          if (currentSnapshot && sound && !disposed && !failed)
            publishSnapshot({ ...currentSnapshot, audio: sound.snapshot() })
        }
      })
      if (!referenceEnvironment)
        environmentVisual = createEnvironmentVisual(
          scene,
          renderer,
          sun,
          hemisphere,
          world
        )
      avatar = await (dependencies?.avatar ?? loadLabAvatar)(
        abort.signal,
        renderer
      )
      if (disposed || failed) {
        disposeCharacter(avatar)
        return
      }
      visual = createCharacterVisual(avatar, LAB_AVATAR.heightMeters)
      const model = visual.model
      scene.add(model)
      model.traverse((object) => {
        if (object instanceof Mesh) object.castShadow = true
      })
      const player = createPlayer(world.surface)
      Object.assign(player, {
        x: view.x,
        z: view.z,
        y: world.surface(view.x, view.z) + 0.03,
        heading: -view.yaw
      })
      const mobility = createMobility({ x: -0.8, z: 1.8 }, world.surface)
      mobility.bicycle.heading = -Math.PI / 4
      // A single original bike is session-owned, independent of region leases.
      // Select a nearby clear spawn; never place it in a mapped obstacle.
      const candidates = [
        { x: -0.8, z: 1.8 },
        { x: -1.7, z: 1.3 },
        { x: -3, z: 2 },
        { x: 3, z: 3 },
        { x: 0, z: 3 },
        { x: 0, z: -3 }
      ]
      const spawn = candidates.find(
        (p) =>
          !world!.collisionSource
            .query({
              minX: p.x - 1.05,
              maxX: p.x + 1.05,
              minZ: p.z - 1.05,
              maxZ: p.z + 1.05
            })
            .some((c) => blocked(p, c, BICYCLE_CONFIG.radius))
      )
      if (spawn)
        Object.assign(mobility.bicycle, spawn, {
          y: world.surface(spawn.x, spawn.z) + 0.03
        })
      const cityFleet=city?createCityFleet(mobility,player,world,()=>currentData??data,world.bridgeReady):undefined
      if(cityFleet&&environmentParams.get('start')==='car'&&cityFleet.startInCar()){orbit.distance=9;orbit.pitch=.45;orbit.yaw=-player.heading}
      const carVisual=cityFleet?.car?createCarVisual():undefined
      if(carVisual&&cityFleet?.car){carVisual.update(cityFleet.car.bicycle,cityFleet.carSurface);scene.add(carVisual.model)}
      const bicycleVisual = createBicycleVisual()
      scene.add(bicycleVisual.model)
      let requestedKind:'bicycle'|'car'|undefined
      let interactionRequested = false,
        manualCamera = 0
      const interact = (kind?:'bicycle'|'car') => {
        requestedKind=kind;interactionRequested = true
      }
      const follow = createThirdPersonCamera(
        camera,
        world.obstacles,
        world.surface
      )
      input = attachLabInput(
        renderer.domElement,
        orbit,
        () => {
          interactionRequested = false
          if(cityFleet)cityFleet.pause();else pauseMobility(mobility, player)
        },
        interact
      )
      function update(delta: number) {
        if (!world || !input) return
        world.streaming?.update(player, {
          x: player.velocityX,
          z: player.velocityZ
        })
        world.streaming?.commit()
        if (interactionRequested) {
          interactionRequested = false
          if(cityFleet){
            cityFleet.interact(requestedKind)
            if(cityFleet.mode()==='car'){orbit.distance=9;orbit.pitch=.45;orbit.yaw=-player.heading}
            else {orbit.distance=5.6;orbit.pitch=.35}
          }else toggleTransport(mobility, player, world)
          requestedKind=undefined
        }
        const physicsStart = performance.now()
        const queriesBefore = world.queryStats()
        if(cityFleet){const before=cityFleet.mode();cityFleet.update(input.read(),orbit.yaw,delta);if(before==='car'&&cityFleet.mode()!=='car'){orbit.distance=5.6;orbit.pitch=.35}}
        
        else updateMobility(
          mobility,
          player,
          input.read(),
          orbit.yaw,
          delta,
          world
        )
        physicsTimes.push(performance.now() - physicsStart)
        const queriesAfter = world.queryStats()
        collisionCandidates =
          queriesAfter.collisions - queriesBefore.collisions
        surfaceCandidates = queriesAfter.surfaces - queriesBefore.surfaces
        if (physicsTimes.length > 120) physicsTimes.shift()
        const mode=cityFleet?.mode()??mobility.mode,driving=mode==='car'
        const riding = mode === 'bicycle',
          bike = mobility.bicycle
        bicycleVisual.model.visible = riding || bike.grounded
        if (bicycleVisual.model.visible) bicycleVisual.update(bike, riding)
        if(carVisual&&cityFleet?.car){carVisual.model.visible=driving||cityFleet.car.bicycle.grounded;if(carVisual.model.visible)carVisual.update(cityFleet.car.bicycle,cityFleet.carSurface)}
        if(visual)visual.model.visible=!driving
        visual?.update(
          {
            ...player,
            cycling: riding
              ? {
                  phase: bike.pedalPhase,
                  steer: bike.steer,
                  lean: bike.lean,
                  pitch: bike.pitch
                }
              : undefined
          },
          delta
        )
        if (input.orbiting()) manualCamera = 1.4
        else manualCamera = Math.max(0, manualCamera - delta)
        if ((riding||driving) && player.speed > 0.3 && !manualCamera) {
          const difference = Math.atan2(
            Math.sin(-player.heading - orbit.yaw),
            Math.cos(-player.heading - orbit.yaw)
          )
          orbit.yaw += difference * -Math.expm1(-Math.min(0.1, delta) / 0.6)
        }
        follow(
          player,
          driving?{...orbit,distance:Math.max(orbit.distance,9)+Math.min(3,player.speed*.15)}:riding
            ? {
                ...orbit,
                distance:
                  Math.max(orbit.distance, 6.4) +
                  Math.min(1.6, player.speed * 0.2)
              }
            : orbit,
          delta
        )
        world.updateVisuals(camera, height, profile, delta)
        const environmentStart = performance.now()
        if (referenceEnvironment) {
          sun.position.set(player.x - 70, player.y + 110, player.z + 50)
          sun.target.position.set(player.x, player.y, player.z)
        } else {
          tickEnvironment(environment, delta)
          environmentVisual?.update(
            readEnvironment(environment),
            player,
            profile,
            delta
          )
        }
        sea?.update(readEnvironment(environment), delta, profile)
        environmentMs = performance.now() - environmentStart
        sound?.update(
          {
            player,
            mode,
            environment: readEnvironment(environment),
            listener: camera.position
          },
          camera.getWorldDirection(audioForward),
          delta
        )
        const conditions = readEnvironment(environment)
        pedestrians?.update(
          currentData ?? data,
          world,
          {
            player,
            bicycle: mobility.bicycle,
            riding: mode!=='foot',
            daylight: conditions.daylight,
            rain: conditions.rain,
            profile
          },
          camera,
          delta
        )
      }
      resize()
      observer = new ResizeObserver(resize)
      observer.observe(container)
      setProfile('balanced')
      update(1 / 60)
      renderer.info.reset()
      renderer.render(scene, camera)
      if (disposed || failed) return
      loadMs = performance.now() - started
      callbacks.controller({
        pedestrians: (command) => {
          pedestrians?.configure(command)
          if (currentSnapshot)
            publishSnapshot({
              ...currentSnapshot,
              pedestrians: pedestrians?.snapshot()
            })
        },
        retryPedestrians: () => {
          void loadPedestrians()
        },
        seaMotion: (value) => {
          sea?.setMotion(value)
          if (currentSnapshot && sea)
            publishSnapshot({
              ...currentSnapshot,
              sea: { motion: sea.motion, bytes: sea.bytes }
            })
        },
        audio: (command) => {
          void sound?.configure(command)
        },
        environment: referenceEnvironment
          ? undefined
          : (command) => {
              setEnvironment(environment, command)
              if (currentSnapshot)
                publishSnapshot({
                  ...currentSnapshot,
                  environment: environmentSnapshot()
                })
            },
        interactTransport: (kind) => {
          interact(kind)
          renderer?.domElement.focus({ preventScroll: true })
        },
        retryRegions: () => world?.streaming?.retry(),
        focus: () => renderer?.domElement.focus({ preventScroll: true }),
        profile: setProfile,
        lighting: setLighting
      })
      callbacks.status('ready')
      loop = createGameLoop(
        update,
        () => {
          if (renderer) {
            renderer.info.reset()
            renderer.render(scene, camera)
          }
        },
        (metrics) => {
          if (disposed || !renderer || !world) return
          const performanceMemory = performance as Performance & {
            memory?: { usedJSHeapSize: number }
          }
          const entity = nearestEntity(player, world.places)
          publishSnapshot({
            pedestrians: pedestrians?.snapshot(),
            pedestriansUnavailable,
            audio: sound?.snapshot(),
            sea: sea ? { motion: sea.motion, bytes: sea.bytes } : undefined,
            environment: environmentSnapshot(),
            transport: cityFleet?.snapshot()??{
              mode: mobility.mode,
              near:
                Math.hypot(
                  player.x - mobility.bicycle.x,
                  player.z - mobility.bicycle.z
                ) <= 2.4,
              message: mobility.message,
              parked: { x: mobility.bicycle.x, z: mobility.bicycle.z },
              phase: mobility.bicycle.pedalPhase,
              steering: mobility.bicycle.steer
            },
            streaming: world.streaming?.snapshot(),
            optimization: world.optimizationStats(),
            avatar: visual!.snapshot(),
            player: { ...player },
            geo: data.coordinates.toGeo(player),
            nearest: entity?.name ?? null,
            collisionName: player.collision
              ? player.collision.startsWith('art/')
                ? 'mobiliário de composição'
                : player.collision.startsWith('coast/')
                  ? 'água — circulação terrestre encerrada'
                  : player.collision.startsWith('access/')
                    ? mobility.mode === 'bicycle'
                      ? 'passeio de pedestres — estacione e continue a pé'
                      : 'ciclovia — utilize o passeio de pedestres'
                    : player.collision.startsWith('stream/')
                      ? 'região ainda indisponível — aguarde ou tente novamente'
                      : (world.places.find(
                          (place) => place.id === player.collision
                        )?.name ??
                        data.geography.features.find(
                          (f) => f.id === player.collision
                        )?.tags.name ??
                        'obstáculo OSM sem nome')
              : null,
            metrics: {
              ...metrics,
              calls: renderer.info.render.calls,
              triangles: renderer.info.render.triangles,
              geometries: renderer.info.memory.geometries,
              textures: renderer.info.memory.textures,
              heapBytes: performanceMemory.memory?.usedJSHeapSize ?? null,
              loadMs,
              width: renderer.domElement.width,
              height: renderer.domElement.height,
              gpu,
              physicsMs:
                physicsTimes.reduce((sum, ms) => sum + ms, 0) /
                (physicsTimes.length || 1),
              physicsP95Ms:
                physicsTimes.slice().sort((a, b) => a - b)[
                  Math.min(
                    physicsTimes.length - 1,
                    Math.floor(physicsTimes.length * 0.95)
                  )
                ] ?? 0,
              physicsSteps: player.physicsSteps,
              collisionCandidates,
              surfaceCandidates
            }
          })
        },
        fail
      )
    } catch {
      if (avatar && !avatar.parent) disposeCharacter(avatar)
      if (!abort.signal.aborted) fail()
    }
  }
  void start()
  return () => {
    if (disposed) return
    disposed = true
    abort.abort()
    loop?.dispose()
    input?.dispose()
    visual?.dispose()
    sea?.dispose()
    environmentVisual?.dispose()
    sound?.dispose()
    pedestrians?.dispose()
    observer?.disconnect()
    callbacks.controller(null)
    world?.streaming?.dispose()
    renderer?.domElement.removeEventListener('webglcontextlost', lost)
    disposeCharacter(
      scene,
      world && !world.streaming ? Object.values(world.materials).flat() : []
    )
    renderer?.dispose()
    renderer?.forceContextLoss()
    renderer?.domElement.remove()
    container.replaceChildren()
  }
}
