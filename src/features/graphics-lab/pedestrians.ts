import type { Point } from './geography'
import { BICYCLE_CONFIG } from './bicycle'
import {
  pedestrianClear,
  pedestrianRoute,
  PEDESTRIAN_RADIUS,
  type PedestrianGraph,
  type PedestrianNode,
  type PedestrianSupport
} from './pedestrianGraph'

export interface PedestrianInput {
  player: Point & { velocityX: number; velocityZ: number }
  bicycle: Point
  parkedVehicles?: (Point & {radius:number})[]
  riding: boolean
  daylight: number
  rain: number
  profile: 'balanced' | 'low' | 'high'
  visible: (point: Point) => boolean
}
export interface Pedestrian extends Point {
  id: string
  y: number
  heading: number
  speed: number
  distance: number
  height: number
  width: number
  variant: number
  pace: number
  fade: number
  state: 'walking' | 'waiting' | 'observing' | 'leaving'
  route: string[]
  anchor: string
  goal: string
  previousGoal: string
  visit: string
  purpose: string
  decisionAt: number
  until: number
  stuck: number
  leg: Point
}
export function createPedestrians(seed = 43017) {
  return {
    enabled: true,
    density: 1,
    seed: seed >>> 0,
    nextId: 1,
    agents: [] as Pedestrian[],
    time: 0,
    remainder: 0,
    spawnAt: 0,
    plans: 0,
    decisions: 0,
    neighbors: 0,
    spawned: 0,
    retired: 0,
    target: 0
  }
}
export type PedestrianPopulation = ReturnType<typeof createPedestrians>
function random(s: PedestrianPopulation) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return s.seed / 4294967296
}
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export function populationTarget(
  s: PedestrianPopulation,
  input: Pick<PedestrianInput, 'profile' | 'daylight' | 'rain'>
) {
  const cap = { balanced: 16, low: 8, high: 20 }[input.profile]
  return s.enabled
    ? Math.round(
        cap *
          Math.max(0, Math.min(1, s.density)) *
          (0.35 + 0.65 * input.daylight) *
          (1 - 0.6 * input.rain)
      )
    : 0
}
function neighbors(agents: Pedestrian[]) {
  const cells = new Map<string, Pedestrian[]>()
  for (const agent of agents) {
    const key = `${Math.floor(agent.x / 3)}:${Math.floor(agent.z / 3)}`,
      list = cells.get(key) ?? []
    list.push(agent)
    cells.set(key, list)
  }
  return (p: Point) => {
    const result: Pedestrian[] = [],
      x = Math.floor(p.x / 3),
      z = Math.floor(p.z / 3)
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        result.push(...(cells.get(`${x + dx}:${z + dz}`) ?? []))
    return result
  }
}
function plan(
  s: PedestrianPopulation,
  a: Pedestrian,
  graph: PedestrianGraph,
  support: PedestrianSupport
) {
  const starts = graph.nodes
    .filter(
      (n) =>
        n.links.length &&
        dist(n, a) < 9 &&
        (n.id === a.anchor || dist(n, a) < 0.4)
    )
    .sort((x, y) => dist(x, a) - dist(y, a))
  const start = starts.find((n) => pedestrianClear(a, n, support))
  if (!start) return false
  const destinations = graph.nodes.filter(
    (n) =>
      n.links.length &&
      dist(n, a) > 12 &&
      dist(n, a) < 65 &&
      n.id !== a.previousGoal &&
      n.id !== a.goal
  )
  const named = (graph.destinations ?? [])
    .filter((d) => d.id !== a.visit)
    .flatMap((d) =>
      d.nodes.flatMap((id) => {
        const node = destinations.find((n) => n.id === id)
        return node ? [{ node, destination: d.id, purpose: d.label }] : []
      })
    )
  // Destinations are public way/area nodes, not unconstrained random headings.
  for (
    let attempt = 0;
    attempt < Math.min(4, destinations.length);
    attempt++
  ) {
    const choice = named.length
      ? named[Math.floor(random(s) * named.length)]
      : undefined
    const goal =
      choice?.node ??
      destinations[Math.floor(random(s) * destinations.length)]
    s.plans++
    const route = pedestrianRoute(graph, start.id, goal.id)
    if (route.length < 2) continue
    a.previousGoal = a.goal
    a.goal = goal.id
    a.visit = choice?.destination ?? goal.source
    a.purpose = choice?.purpose ?? `Passear até ${goal.label}`
    a.route = route
    a.leg = { x: a.x, z: a.z }
    a.state = 'walking'
    a.stuck = 0
    return true
  }
  return false
}
function spawn(
  s: PedestrianPopulation,
  graph: PedestrianGraph,
  support: PedestrianSupport,
  input: PedestrianInput
) {
  const candidates = graph.nodes.filter((n) => {
    const d = dist(n, input.player)
    return (
      n.links.length && d > 12 && d < 105 && (d > 40 || !input.visible(n))
    )
  })
  for (
    let attempt = 0;
    attempt < Math.min(candidates.length, 12);
    attempt++
  ) {
    const node = candidates[Math.floor(random(s) * candidates.length)]
    if (
      !pedestrianClear(node, node, support) ||
      dist(node, input.bicycle) < 2 ||
      input.parkedVehicles?.some(v=>dist(node,v)<v.radius+1) ||
      s.agents.some((a) => dist(a, node) < 2.5)
    )
      continue
    const agent: Pedestrian = {
      id: `ped-${s.nextId++}`,
      x: node.x,
      z: node.z,
      y: support.ground(node.x, node.z) + 0.03,
      heading: random(s) * Math.PI * 2,
      speed: 0,
      distance: 0,
      height: 1.58 + random(s) * 0.32,
      width: 0.9 + random(s) * 0.2,
      variant: Math.floor(random(s) * 6),
      pace: 0.85 + random(s) * 0.5,
      fade: 0,
      state: 'observing',
      route: [],
      anchor: node.id,
      goal: '',
      previousGoal: '',
      visit: '',
      purpose: `Observar ${node.label}`,
      decisionAt: s.time + random(s) * 2,
      until: s.time + 0.5 + random(s) * 5,
      stuck: 0,
      leg: { x: node.x, z: node.z }
    }
    s.agents.push(agent)
    s.spawned++
    return
  }
}
function corridorDistance(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    t = Math.max(
      0,
      Math.min(
        1,
        ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)
      )
    )
  return dist(p, { x: a.x + dx * t, z: a.z + dz * t })
}
export function stepPedestrians(
  s: PedestrianPopulation,
  graph: PedestrianGraph,
  support: PedestrianSupport,
  input: PedestrianInput,
  delta: number
) {
  if (!Number.isFinite(delta) || delta <= 0 || delta > 0.25) {
    s.remainder = 0
    return
  }
  s.remainder += delta
  let routeBudget = 2
  while (s.remainder + 1e-9 >= 0.05) {
    s.remainder -= 0.05
    s.time += 0.05
    s.target = populationTarget(s, input)
    const near = neighbors(s.agents)
    if (s.time >= s.spawnAt) {
      s.spawnAt = s.time + 0.7
      const live = s.agents.filter((a) => a.state !== 'leaving')
      if (live.length < s.target && s.agents.length < 24)
        spawn(s, graph, support, input)
      if (live.length > s.target) {
        const retire = live
          .filter(
            (a) =>
              !s.enabled ||
              (dist(a, input.player) > 28 && !input.visible(a))
          )
          .sort((a, b) => dist(b, input.player) - dist(a, input.player))[0]
        if (retire) retire.state = 'leaving'
      }
    }
    for (const a of s.agents) {
      if (
        a.state === 'leaving' &&
        s.enabled &&
        s.target > 0 &&
        dist(a, input.player) < 110 &&
        input.visible(a) &&
        pedestrianClear(a, a, support)
      )
        a.state = a.route.length ? 'walking' : 'observing'
      if (
        !s.enabled ||
        dist(a, input.player) > 155 ||
        !pedestrianClear(a, a, support)
      )
        a.state = 'leaving'
      if (a.state === 'leaving') {
        a.fade = Math.max(0, a.fade - 0.05 / 0.8)
        a.speed = 0
        continue
      }
      a.fade = Math.min(1, a.fade + 0.05 / 0.8)
      if (a.decisionAt <= s.time) {
        a.decisionAt = s.time + 0.5
        s.decisions++
        if (a.route.some((id) => !graph.byId.has(id))) {
          a.route = []
          a.state = 'waiting'
          a.until = s.time + 1
        }
        if (!a.route.length && a.until <= s.time && routeBudget > 0) {
          routeBudget--
          if (!plan(s, a, graph, support)) {
            a.state = 'waiting'
            a.until = s.time + 2
          }
        }
      }
      if (!a.route.length) {
        a.speed = 0
        continue
      }
      let target: PedestrianNode | undefined = graph.byId.get(a.route[0])
      if (target && dist(a, target) < 0.35) {
        a.anchor = target.id
        a.leg = { x: target.x, z: target.z }
        a.route.shift()
        target = graph.byId.get(a.route[0])
      }
      if (!target) {
        a.route = []
        a.state = 'observing'
        a.speed = 0
        a.until =
          s.time +
          (4 + random(s) * 18) *
            (1 + (1 - input.daylight) * 0.6) *
            (1 - input.rain * 0.35)
        a.purpose = 'Pausa para observar o ambiente'
        continue
      }
      const distance = dist(a, target),
        direction = {
          x: (target.x - a.x) / distance,
          z: (target.z - a.z) / distance
        }
      const nearby = near(a).filter(
        (other) => other !== a && other.state !== 'leaving'
      )
      s.neighbors += nearby.length
      const hazards: {
        x: number
        z: number
        radius: number
        clearance: number
      }[] = nearby.map((other) => ({
        x: other.x,
        z: other.z,
        radius: 0.75,
        clearance: 0.62
      }))
      // Agents yield; the player is never pushed or assigned a new physical position.
      hazards.push({
        x: input.player.x + input.player.velocityX * 0.25,
        z: input.player.z + input.player.velocityZ * 0.25,
        radius: input.riding ? 1.7 : 0.9,
        clearance: input.riding ? 1.4 : 0.75
      })
      const bicycleClearance =
        BICYCLE_CONFIG.radius + PEDESTRIAN_RADIUS + 0.05
      hazards.push({
        ...input.player,
        radius: input.riding ? bicycleClearance + 0.3 : 0.9,
        clearance: input.riding ? bicycleClearance : 0.75
      })
      if (!input.riding)
        hazards.push({
          ...input.bicycle,
          radius: bicycleClearance + 0.3,
          clearance: bicycleClearance
        })
      for(const v of input.parkedVehicles??[]){
        const clearance=v.radius+PEDESTRIAN_RADIUS+.05
        hazards.push({...v,radius:clearance+.3,clearance})
      }
      let steerX = direction.x,
        steerZ = direction.z
      for (const h of hazards) {
        const d = dist(a, h)
        if (d < h.radius + 0.8 && d > 0.001) {
          const force = (h.radius + 0.8 - d) * 1.2
          steerX += ((a.x - h.x) / d) * force
          steerZ += ((a.z - h.z) / d) * force
        }
      }
      const magnitude = Math.hypot(steerX, steerZ) || 1
      const pace = a.pace * (1 + input.rain * 0.08),
        length = Math.min(distance, pace * 0.05)
      const candidates = [
        {
          x: a.x + (steerX / magnitude) * length,
          z: a.z + (steerZ / magnitude) * length
        },
        { x: a.x + direction.x * length, z: a.z + direction.z * length }
      ]
      const next = candidates.find(
        (p) =>
          corridorDistance(p, a.leg, target!) <
            (target!.deviation ?? 0.7) &&
          hazards.every(
            (h) => dist(p, h) > h.clearance || dist(p, h) > dist(a, h)
          ) &&
          pedestrianClear(a, p, support)
      )
      if (!next) {
        a.speed = 0
        a.stuck += 0.05
        a.state = 'waiting'
        if (a.stuck > 2) {
          a.route = []
          a.until = s.time + 1 + random(s)
          a.stuck = 0
        }
        continue
      }
      const traveled = dist(a, next)
      a.heading = Math.atan2(next.x - a.x, -(next.z - a.z))
      a.x = next.x
      a.z = next.z
      a.y = support.ground(a.x, a.z) + 0.03
      a.distance += traveled
      a.speed = traveled / 0.05
      a.stuck = 0
      a.state = 'walking'
    }
    const before = s.agents.length
    s.agents = s.agents.filter((a) => a.state !== 'leaving' || a.fade > 0)
    s.retired += before - s.agents.length
  }
}
