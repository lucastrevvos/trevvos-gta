import { spawnSync } from 'node:child_process'
const origin = process.argv[2] ?? 'http://127.0.0.1:5173',
  selection = process.argv[3] ?? 'all'
const scenarios = [
  {
    name: 'day-walk',
    only: 'locomotion',
    hour: '14',
    weather: 'clear',
    bicycle: '0',
    profile: 'balanced'
  },
  {
    name: 'night-congestion',
    only: 'collision',
    hour: '22',
    weather: 'clear',
    bicycle: '0',
    profile: 'balanced'
  },
  {
    name: 'rain-bicycle',
    only: 'locomotion',
    hour: '14',
    weather: 'rain',
    bicycle: '1',
    profile: 'balanced'
  },
  {
    name: 'day-low',
    only: 'plaza',
    hour: '14',
    weather: 'clear',
    bicycle: '0',
    profile: 'low'
  }
].filter(
  (_, index) =>
    selection === 'all' ||
    (selection === 'day'
      ? index === 0
      : selection === 'low'
        ? index === 3
        : index > 0)
)
for (const s of scenarios)
  for (const npcs of ['off', 'on']) {
    const result = spawnSync(
      process.execPath,
      ['scripts/benchmark-world.mjs', origin, `${s.name}-${npcs}`, 'on'],
      {
        stdio: 'inherit',
        env: {
          ...process.env,
          TREVVOS_BENCH_OUTPUT: 'docs/playtests/issue-43',
          TREVVOS_BENCH_ONLY: s.only,
          TREVVOS_BENCH_NPCS: npcs,
          TREVVOS_BENCH_WARMUP: '1200',
          TREVVOS_BENCH_FRAMES: '600',
          TREVVOS_BENCH_ENV: 'simulated',
          TREVVOS_BENCH_STREAMING: 'on',
          TREVVOS_BENCH_HOUR: s.hour,
          TREVVOS_BENCH_WEATHER: s.weather,
          TREVVOS_BENCH_BICYCLE: s.bicycle,
          TREVVOS_BENCH_PROFILE: s.profile,
          TREVVOS_BENCH_AUDIO: 'off',
          TREVVOS_BENCH_SHOTS: '0'
        }
      }
    )
    if (result.status !== 0) process.exit(result.status ?? 1)
  }
