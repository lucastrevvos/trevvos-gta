import {
  Frustum,
  Matrix4,
  Sphere,
  Vector3,
  type Object3D,
  type PerspectiveCamera
} from 'three'
import type { LabData, Point } from './geography'
import type { LabWorld } from './world'
import {
  preparePedestrianGraph,
  type PedestrianGraph,
  type PedestrianSupport
} from './pedestrianGraph'
import {
  createPedestrians,
  populationTarget,
  stepPedestrians,
  type PedestrianInput
} from './pedestrians'
import { createPedestrianVisual } from './pedestrianVisual'

export interface PedestrianCommand {
  enabled?: boolean
  density?: number
}
export function createPedestrianSession(template: Object3D) {
  const state = createPedestrians(),
    visual = createPedestrianVisual(template)
  let graph: PedestrianGraph = {
    nodes: [],
    byId: new Map(),
    estimatedJoins: 0
  }
  let build: ReturnType<typeof preparePedestrianGraph> | undefined,
    lastData: LabData | undefined,
    center: Point = { x: Infinity, z: Infinity }
  let cpuMs = 0,
    animationMs = 0,
    graphMs = 0,
    graphPeakMs = 0,
    disposed = false
  const frustum = new Frustum(),
    matrix = new Matrix4(),
    sphere = new Sphere(new Vector3(), 1.5)
  return {
    root: visual.root,
    configure(command: PedestrianCommand) {
      if (command.enabled !== undefined) state.enabled = command.enabled
      if (Number.isFinite(command.density))
        state.density = Math.max(0, Math.min(1, command.density!))
    },
    update(
      data: LabData,
      world: LabWorld,
      input: Omit<PedestrianInput, 'visible'>,
      camera: PerspectiveCamera,
      delta: number
    ) {
      if (disposed) return
      if (populationTarget(state, input) === 0 && !state.agents.length) {
        build?.return(graph)
        build = undefined
        lastData = undefined
        cpuMs = animationMs = graphMs = 0
        state.target = 0
        return
      }
      const support: PedestrianSupport = {
        collisions: world.collisionSource,
        ground: world.surface,
        bounds: world.playable
      }
      if (
        lastData !== data ||
        Math.hypot(center.x - input.player.x, center.z - input.player.z) >
          45
      ) {
        build?.return(graph)
        lastData = data
        center = { x: input.player.x, z: input.player.z }
        build = preparePedestrianGraph(data, support, center)
      }
      const start = performance.now()
      // Preparation is incremental; individual feature/row work can exceed the
      // soft 1.2 ms slice. Peak cost is exposed, never advertised as a hard cap.
      for (
        let slices = 0;
        build && slices < 32 && performance.now() - start < 1.2;
        slices++
      ) {
        const next = build.next()
        if (next.done) {
          graph = next.value
          build = undefined
        }
      }
      graphMs = performance.now() - start
      graphPeakMs = Math.max(graphPeakMs, graphMs)
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(
        matrix.multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse
        )
      )
      const visible = (p: Point) => {
        sphere.center.set(p.x, world.surface(p.x, p.z) + 0.9, p.z)
        return frustum.intersectsSphere(sphere)
      }
      const simulation = performance.now()
      stepPedestrians(state, graph, support, { ...input, visible }, delta)
      cpuMs = performance.now() - simulation
      const animation = performance.now()
      visual.update(state.agents, camera, delta, input.profile)
      animationMs = performance.now() - animation
    },
    snapshot() {
      return {
        enabled: state.enabled,
        density: state.density,
        target: state.target,
        active: state.agents.length,
        ...visual.snapshot(),
        preparing: Boolean(build),
        walking: state.agents.filter((a) => a.speed > 0.05).length,
        waiting: state.agents.filter((a) => a.state === 'waiting').length,
        observing: state.agents.filter((a) => a.state === 'observing')
          .length,
        leaving: state.agents.filter((a) => a.state === 'leaving').length,
        distance: state.agents.reduce((sum, a) => sum + a.distance, 0),
        spawned: state.spawned,
        retired: state.retired,
        plans: state.plans,
        decisions: state.decisions,
        neighborCandidates: state.neighbors,
        nodes: graph.nodes.length,
        estimated: graph.nodes.filter((n) => n.estimated).length,
        joins: graph.estimatedJoins,
        cpuMs,
        animationMs,
        graphMs,
        graphPeakMs,
        purposes: state.agents
          .slice(0, 3)
          .map((a) => `${a.id}: ${a.purpose}`)
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      build?.return(graph)
      build = undefined
      lastData = undefined
      state.agents.length = 0
      graph.nodes.length = 0
      graph.byId.clear()
      visual.dispose()
    }
  }
}
export type PedestrianDiagnostics = ReturnType<
  ReturnType<typeof createPedestrianSession>['snapshot']
>
