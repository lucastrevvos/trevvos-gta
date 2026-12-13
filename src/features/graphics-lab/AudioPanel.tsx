import type { SoundSettings } from './soundModel'
import type { SoundSnapshot } from './soundscape'

export function AudioPanel({
  audio,
  disabled,
  onCommand
}: {
  audio: SoundSnapshot | undefined
  disabled: boolean
  onCommand: (command: Partial<SoundSettings>) => void
}) {
  const status = {
    off: 'Desativado',
    starting: 'Preparando áudio',
    running: 'Ativo',
    suspended: 'Suspenso — ative novamente se necessário',
    unavailable: 'Web Audio indisponível neste navegador',
    error: 'Áudio indisponível — tente ativar novamente'
  }
  return (
    <fieldset className="lab-environment" disabled={disabled}>
      <legend>Paisagem sonora</legend>
      <button
        type="button"
        onClick={() => onCommand({ enabled: !audio?.enabled })}
      >
        {audio?.enabled ? 'Desativar áudio' : 'Ativar áudio'}
      </button>
      <output aria-label="Estado do áudio">
        {status[audio?.status ?? 'off']}
      </output>
      <label>
        <input
          type="checkbox"
          checked={audio?.muted ?? false}
          onChange={(event) => onCommand({ muted: event.target.checked })}
        />{' '}
        Silenciar áudio
      </label>
      {(['master', 'ambient', 'motion'] as const).map((key) => (
        <label key={key}>
          {
            {
              master: 'Volume geral',
              ambient: 'Volume ambiente',
              motion: 'Volume locomoção'
            }[key]
          }
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={audio?.[key] ?? 0}
            onChange={(event) =>
              onCommand({ [key]: event.target.valueAsNumber })
            }
          />
        </label>
      ))}
      <p>
        Áudio original sintetizado. Ative para ouvir; pausa ao sair da
        janela. Reative após uma suspensão do navegador.
      </p>
      <output aria-label="Diagnóstico do áudio">
        {audio?.area ?? 'Centro Histórico'} · {audio?.voices ?? 0}/9 fontes
        · {audio?.nodes ?? 0} nós ·{' '}
        {((audio?.bufferBytes ?? 0) / 1048576).toFixed(2)} MiB PCM ·{' '}
        {audio?.impacts ?? 0} passos · CPU áudio{' '}
        {audio?.cpuMs.toFixed(3) ?? '0'} ms
      </output>
    </fieldset>
  )
}
