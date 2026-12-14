import { expect, type Page } from '@playwright/test'

// Waypoints on mapped public Praça XV paths, Largo da Alfândega and Paulo Fontes.
// This driver ONLY uses native keyboard/mouse input, reads HUD coordinates, and
// never writes simulation state, reloads, changes presets or advances the clock.
export const CORRIDOR_ROUTE: readonly (readonly [number, number])[] = [
  [-18, 5],
  [-38, 9],
  [-45, 15],
  [-56, 8],
  [-61, 4],
  [-96, 57],
  [-118, 89],
  [-150, 75],
  [-175, 55],
  [-235, 50],
  [-263, 49],
  [-294, 51],
  [-350, 20],
  [-367, 3]
]
export async function walkCorridor(
  page: Page,
  mark: (name: string) => Promise<void> = async () => {},
  options: {
    onBlocked?: () => Promise<void>
    short?: boolean
    route?: readonly (readonly [number, number])[]
    destination?: () => Promise<void>
  } = {}
) {
  let yaw = 0
  const position = async () =>
    (await page.getByLabel('Posição local do jogador').textContent())!
      .split('/')
      .map(Number)
  async function look(x: number, z: number) {
    const p = await position(),
      target = Math.atan2(-(x - p[0]), -(z - p[2]))
    let difference = Math.atan2(
      Math.sin(target - yaw),
      Math.cos(target - yaw)
    )
    while (Math.abs(difference) > 0.006) {
      const pixels = Math.max(
        -250,
        Math.min(250, Math.round(-difference / 0.005))
      )
      await page.mouse.move(700, 400)
      await page.mouse.down()
      await page.mouse.move(700 + pixels, 400, {
        steps: Math.max(1, Math.ceil(Math.abs(pixels) / 50))
      })
      await page.mouse.up()
      yaw -= pixels * 0.005
      difference = Math.atan2(
        Math.sin(target - yaw),
        Math.cos(target - yaw)
      )
    }
  }
  let previousDistance = 0
  async function walk(
    points: readonly (readonly [number, number])[],
    back = false
  ) {
    for (let i = 0; i < points.length; i++) {
      if (options.route) {
        await page.keyboard.up('w')
        await page.keyboard.up('Shift')
        await page.waitForTimeout(350)
        if (i % 10 === 0)
          console.log(
            `Coastal route ${back ? 'return' : 'outbound'} ${i}/${points.length}: ${await position()}`
          )
      }
      const [x, z] = points[i],
        start = Date.now()
      if (i > 2 || back) await page.keyboard.down('Shift')
      await look(x, z)
      await page.keyboard.down('w')
      let previous = await position(),
        stuckAt = Date.now()
      while (true) {
        await page.waitForTimeout(180)
        const p = await position()
        const remaining = Math.hypot(x - p[0], z - p[2])
        if (options.route && remaining < 4) await page.keyboard.up('Shift')
        if (back && i === points.length - 1 && remaining < 5)
          await page.keyboard.up('Shift')
        if (
          remaining <
          (back && i === points.length - 1
            ? 0.8
            : options.route
              ? 0.5
              : 1.6)
        )
          break
        if (Math.hypot(p[0] - previous[0], p[2] - previous[2]) > 0.25) {
          stuckAt = Date.now()
          previous = p
        }
        if (
          options.onBlocked &&
          Date.now() - stuckAt > 1500 &&
          (
            await page.getByLabel('Estado da exploração').textContent()
          )?.includes('região indisponível')
        ) {
          await page.keyboard.up('w')
          await page.keyboard.up('Shift')
          await options.onBlocked()
          stuckAt = Date.now()
          await page.keyboard.down('Shift')
          await page.keyboard.down('w')
        }
        if (
          Date.now() - stuckAt > 5500 ||
          Date.now() - start > (options.route ? 90000 : 45000)
        )
          throw new Error(
            `Continuous route blocked at ${p.join('/')} toward ${x}/${z}: ${await page.getByLabel('Estado da exploração').textContent()}`
          )
        await look(x, z)
      }
      const distance = Number(
        await page.getByLabel('Distância percorrida no Lab').textContent()
      )
      expect(distance).toBeGreaterThan(previousDistance)
      previousDistance = distance
      if (
        (!back &&
          (options.route
            ? i === points.length - 1
            : [8, 13].includes(i))) ||
        (back && i === points.length - 1)
      ) {
        await page.keyboard.up('w')
        await page.keyboard.up('Shift')
        await page.waitForTimeout(500)
        if (!options.route && !back && i === 8) await look(-206, 16)
        if (!options.route && !back && i === 13) await look(-300, -12)
        await mark(
          back ? 'returned-plaza' : i === 8 ? 'alfandega' : 'mercado'
        )
      }
    }
  }
  const route =
    options.route ??
    (options.short ? CORRIDOR_ROUTE.slice(0, 9) : CORRIDOR_ROUTE)
  await walk(route)
  await options.destination?.()
  await walk([...route.slice(0, -1)].reverse().concat([[0, 0]]), true)
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  await expect(page.getByLabel('Velocidade efetiva no Lab')).toHaveText(
    '0.000'
  )
  const p = await position()
  expect(Math.hypot(p[0], p[2])).toBeLessThan(2)
  await look(p[0], p[2] - 50)
}
