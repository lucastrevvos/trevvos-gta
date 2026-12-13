import { useState } from 'react'
import {
  ENVIRONMENT_PRESETS,
  environmentTime,
  type EnvironmentCommand,
  type Weather
} from './environment'
import type { LabSnapshot } from './session'

export function EnvironmentPanel({
  environment,
  disabled,
  onCommand
}: {
  environment: LabSnapshot['environment']
  disabled: boolean
  onCommand: (command: EnvironmentCommand) => void
}) {
  const [selected, setSelected] = useState<string | null>(null)
  const labels = {
    morning: 'Manhã',
    afternoon: 'Tarde',
    sunset: 'Pôr do sol',
    night: 'Noite'
  }
  function hour(value: string) {
    setSelected(value)
    const [h, m] = value.split(':').map(Number)
    if (Number.isFinite(h) && Number.isFinite(m))
      onCommand({ hour: h + m / 60 })
  }
  return (
    <fieldset
      className="lab-environment"
      disabled={disabled || environment?.reference}
    >
      <legend>Living City Lab · ambiente simulado</legend>
      <output aria-label="Relógio virtual">
        {environmentTime(environment?.hour ?? 14)}
      </output>
      {environment?.reference ? (
        <p>
          Referência estática: abra /graphics-lab para simular o ambiente.
        </p>
      ) : null}
      <div className="lab-environment-presets">
        {Object.entries(ENVIRONMENT_PRESETS).map(([key, value]) => (
          <button
            type="button"
            key={key}
            onClick={() => hour(environmentTime(value))}
          >
            {labels[key as keyof typeof labels]}
          </button>
        ))}
      </div>
      <label>
        Selecionar horário
        <input
          aria-label="Selecionar horário"
          type="time"
          value={selected ?? environmentTime(environment?.hour ?? 14)}
          onChange={(event) => hour(event.target.value)}
        />
      </label>
      <label>
        Velocidade do relógio (segundos virtuais/s)
        <input
          aria-label="Velocidade do relógio"
          type="number"
          min="0"
          max="3600"
          step="10"
          value={environment?.rate ?? 60}
          onChange={(event) =>
            onCommand({ rate: event.target.valueAsNumber })
          }
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={environment?.paused ?? false}
          onChange={(event) => onCommand({ paused: event.target.checked })}
        />{' '}
        Pausar relógio
      </label>
      <label>
        Clima simulado
        <select
          aria-label="Clima simulado"
          value={environment?.weather ?? 'clear'}
          onChange={(event) =>
            onCommand({ weather: event.target.value as Weather })
          }
        >
          <option value="clear">Céu limpo</option>
          <option value="cloudy">Nublado</option>
          <option value="rain">Chuva</option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={environment?.effects ?? true}
          onChange={(event) => onCommand({ effects: event.target.checked })}
        />{' '}
        Efeitos de chuva e piso molhado
      </label>
      <p>
        Local e fictício: sem relógio real ou API meteorológica. Transições
        graduais; pausa não impede ajustes manuais.
      </p>
      <output aria-label="Recursos ambientais">
        {environment?.drops ?? 0} gotas · {environment?.localLights ?? 0}{' '}
        luzes locais sem sombras · CPU ambiente{' '}
        {environment?.cpuMs.toFixed(3) ?? '0'} ms
      </output>
    </fieldset>
  )
}
