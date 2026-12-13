import type {
  PedestrianCommand,
  PedestrianDiagnostics
} from './pedestrianSession'

export function PedestrianPanel({
  population,
  unavailable,
  disabled,
  onCommand,
  onRetry
}: {
  population: PedestrianDiagnostics | undefined
  unavailable: boolean
  disabled: boolean
  onCommand: (command: PedestrianCommand) => void
  onRetry: () => void
}) {
  return (
    <fieldset className="lab-environment" disabled={disabled}>
      <legend>Vida na praça · pedestres</legend>
      {unavailable ? (
        <p>
          Pedestres indisponíveis.{' '}
          <button type="button" onClick={onRetry}>
            Tentar pedestres novamente
          </button>
        </p>
      ) : !population ? (
        <p>Preparando modelos e caminhos…</p>
      ) : (
        <>
          <label>
            <input
              type="checkbox"
              checked={population.enabled}
              onChange={(event) =>
                onCommand({ enabled: event.target.checked })
              }
            />{' '}
            Habilitar pedestres
          </label>
          <label>
            Densidade dos pedestres{' '}
            <input
              type="range"
              min="0"
              max="1"
              step="0.25"
              value={population.density}
              onChange={(event) =>
                onCommand({ density: event.target.valueAsNumber })
              }
            />
          </label>
          <output aria-label="População de pedestres">
            {population.active} ativos / alvo {population.target} ·{' '}
            {population.visible} visíveis · limite 24
          </output>
          <output aria-label="NPCs ativos">{population.active}</output>
          <output aria-label="Pedestres caminhando">
            {population.walking}
          </output>
          <output aria-label="Distância dos pedestres">
            {population.distance.toFixed(2)}
          </output>
          <output aria-label="Diagnóstico dos pedestres">
            {population.preparing ? 'Preparando rotas · ' : ''}
            {population.waiting} aguardando · {population.observing}{' '}
            observando · {population.leaving} saindo · {population.plans}{' '}
            planos · {population.nodes} pontos / {population.estimated}{' '}
            estimados · {population.joins} conexões estimadas ·{' '}
            {population.spawned} criados / {population.retired} retirados ·
            CPU simulação {population.cpuMs.toFixed(3)} ms · animação{' '}
            {population.animationMs.toFixed(3)} ms · preparação{' '}
            {population.graphMs.toFixed(3)} ms (pico{' '}
            {population.graphPeakMs.toFixed(2)})
          </output>
          <p>{population.purposes.join(' · ')}</p>
        </>
      )}
      <p>
        Rotinas fictícias em caminhos OSM; circulação interna de áreas
        públicas pavimentadas e pequenas conexões são estimativas de
        gameplay. Menos movimento à noite/chuva; sem entrar em edifícios.
        Pedestres cedem ao jogador e à bicicleta.
      </p>
    </fieldset>
  )
}
