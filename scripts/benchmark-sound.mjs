import { spawnSync } from 'node:child_process'
const origin = process.argv[2] ?? 'http://127.0.0.1:5173'
for (const pass of [1, 2])
  for (const [name, weather, bicycle] of [
    ['day-foot', 'clear', '0'],
    ['rain-bike', 'rain', '1']
  ])
    for (const audio of pass === 1 ? ['off', 'on'] : ['on', 'off']) {
      const result = spawnSync(
        process.execPath,
        [
          'scripts/benchmark-world.mjs',
          origin,
          `${name}-${audio}-${pass}`,
          'on'
        ],
        {
          stdio: 'inherit',
          env: {
            ...process.env,
            TREVVOS_BENCH_OUTPUT: 'docs/playtests/issue-41',
            TREVVOS_BENCH_ONLY: 'locomotion',
            TREVVOS_BENCH_AUDIO: audio,
            TREVVOS_BENCH_BICYCLE: bicycle,
            TREVVOS_BENCH_FRAMES: '600',
            TREVVOS_BENCH_STREAMING: 'on',
            TREVVOS_BENCH_ENV: 'simulated',
            TREVVOS_BENCH_HOUR: '14',
            TREVVOS_BENCH_WEATHER: weather,
            TREVVOS_BENCH_SHOTS: '0'
          }
        }
      )
      if (result.status !== 0) process.exit(result.status ?? 1)
    }
