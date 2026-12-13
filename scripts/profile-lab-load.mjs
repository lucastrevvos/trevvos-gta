// Diagnostic CPU sampling only; do not use this run as a GPU/FPS comparison.
import { chromium, expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
const browser = await chromium.launch({
  args:
    process.platform === 'win32'
      ? ['--use-angle=d3d11', '--enable-gpu']
      : []
})
try {
  const page = await browser.newPage({
      viewport: { width: 1280, height: 800 }
    }),
    cdp = await page.context().newCDPSession(page)
  await cdp.send('Profiler.enable')
  await cdp.send('Profiler.start')
  const start = performance.now()
  await page.goto(
    (process.argv[2] ?? 'http://127.0.0.1:5173') +
      '/graphics-lab?clock=paused&hour=14&weather=clear&pedestrians=on'
  )
  await expect(page.locator('.lab-status')).toContainText(
    'Cenário pronto',
    { timeout: 30000 }
  )
  const readyMs = performance.now() - start
  await page.waitForTimeout(2500)
  const { profile } = await cdp.send('Profiler.stop'),
    nodes = new Map(profile.nodes.map((n) => [n.id, n])),
    sums = new Map()
  for (let i = 0; i < (profile.samples?.length ?? 0); i++) {
    const node = nodes.get(profile.samples[i]),
      frame = node.callFrame,
      key = `${frame.functionName || '(anonymous)'}|${frame.url}|${frame.lineNumber + 1}`,
      row = sums.get(key) ?? {
        function: frame.functionName || '(anonymous)',
        url: frame.url,
        line: frame.lineNumber + 1,
        sampledSelfMs: 0
      }
    row.sampledSelfMs += (profile.timeDeltas?.[i] ?? 0) / 1000
    sums.set(key, row)
  }
  await writeFile(
    'docs/playtests/issue-46/load-cpu-profile.json',
    JSON.stringify(
      {
        method:
          'Chromium CDP CPU sampling from navigation through ready + 2.5s. Sampled self time, not exact timings or a GPU/FPS benchmark. No concurrent GPU tasks.',
        browser: browser.version(),
        readyMs,
        top: [...sums.values()]
          .sort((a, b) => b.sampledSelfMs - a.sampledSelfMs)
          .slice(0, 35)
      },
      null,
      2
    ) + '\n'
  )
  console.log('CPU load profile captured')
} finally {
  await browser.close()
}
