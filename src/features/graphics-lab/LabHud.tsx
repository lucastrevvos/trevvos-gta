import { useMemo } from 'react'
import type { LabData } from './geography'
import { localPoints } from './geography'
import type { LabSnapshot } from './session'
import { environmentTime } from './environment'

export function LabHud({
  data,
  snapshot
}: {
  data: LabData | null
  snapshot: LabSnapshot | null
}) {
  const roads = useMemo(
    () =>
      data
        ? data.geography.features.flatMap((feature) =>
            feature.geometry.type === 'LineString' && feature.tags.highway
              ? [
                  localPoints(data, feature.geometry.coordinates)
                    .map(
                      (p, i) =>
                        `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.z.toFixed(1)}`
                    )
                    .join('')
                ]
              : []
          )
        : [],
    [data]
  )
  const points = useMemo(
    () =>
      data
        ? data.geography.features.flatMap((feature) =>
            feature.geometry.type === 'Point' && feature.tags.shop
              ? [
                  {
                    ...localPoints(data, [feature.geometry.coordinates])[0],
                    id: feature.id
                  }
                ]
              : []
          )
        : [],
    [data]
  )
  const player = snapshot?.player
  const x = player?.x ?? 0,
    z = player?.z ?? 0,
    heading = (((player?.heading ?? 0) * 180) / Math.PI + 360) % 360
  return (
    <aside className="lab-hud" aria-label="HUD Graphics Lab">
      <svg
        role="img"
        aria-label="Minimapa geográfico do Lab"
        viewBox={`${x - 60} ${z - 60} 120 120`}
      >
        <g className="lab-mini-roads">
          {roads.map((road, index) => (
            <path key={index} d={road} />
          ))}
        </g>
        <g className="lab-mini-poi">
          {points.map((point) => (
            <circle key={point.id} cx={point.x} cy={point.z} r="1.7" />
          ))}
        </g>
        {data ? (
          <rect
            x={data.bounds.minX + 14}
            y={data.bounds.minZ + 14}
            width={data.bounds.maxX - data.bounds.minX - 28}
            height={data.bounds.maxZ - data.bounds.minZ - 28}
            className="lab-mini-boundary"
          />
        ) : null}
        {snapshot?.transport?.car?.resident&&snapshot.transport.mode!=='car'&&<g data-testid="city-car-marker"><title>Carro experimental</title><rect x={snapshot.transport.car.x-1.8} y={snapshot.transport.car.z-1.1} width="3.6" height="2.2" rx=".5" fill="#3579b0" stroke="white" strokeWidth=".5"/></g>}
        <path
          d="M0,-5 L3,4 L0,2 L-3,4 Z"
          transform={`translate(${x} ${z}) rotate(${heading})`}
          className="lab-mini-player"
        />
      </svg>
      <div className="lab-hud-info">
        <p className="lab-eyebrow">N ↑ · Centro Histórico · 120 m</p>
        {snapshot?.environment ? (
          <p className="lab-environment-time" aria-label="Ambiente atual">
            {environmentTime(snapshot.environment.hour)} ·{' '}
            {snapshot.environment.weather === 'rain'
              ? 'Chuva'
              : snapshot.environment.weather === 'cloudy'
                ? 'Nublado'
                : 'Limpo'}{' '}
            · simulado
          </p>
        ) : null}
        <div className="lab-telemetry">
          <output aria-label="Velocidade no Lab">
            {(
              (player?.speed ?? 0) *
              (snapshot?.transport?.mode !== 'foot' && snapshot?.transport?.mode ? 3.6 : 1)
            ).toFixed(1)}{' '}
            <small>
              {snapshot?.transport?.mode !== 'foot' && snapshot?.transport?.mode ? 'km/h' : 'm/s'}
            </small>
          </output>
          <output aria-label="Orientação no Lab">
            {heading.toFixed(0)}°
          </output>
        </div>
        <p aria-label="Modo de transporte">
          {snapshot?.transport?.mode === 'car'?'Carro':snapshot?.transport?.mode === 'bicycle' ? 'Bicicleta' : 'A pé'}
        </p>
        <p role="status" aria-label="Interação de transporte">
          {snapshot?.transport?.message ||
            (snapshot?.transport?.car&&snapshot.transport.mode==='foot'?`Carro a ${Math.round(snapshot.transport.car.distance)} m · E para interagir com veículo próximo`:snapshot?.transport?.near
              ? 'E · montar bicicleta gratuita experimental'
              : 'Bicicleta experimental próxima ao início da Praça XV · E para interagir')}
        </p>
        <p role="status" aria-label="Animação no Lab">
          {snapshot?.transport?.mode==='car'?'Dirigindo':snapshot?.transport?.mode === 'bicycle'
            ? player && player.speed > 0.1
              ? 'Pedalando'
              : 'Bicicleta parada'
            : player?.animation === 'run'
              ? 'Correndo'
              : player?.animation === 'walk'
                ? 'Caminhando'
                : 'Parado'}
        </p>
        <p className="lab-nearest" aria-label="Local próximo">
          {snapshot?.nearest ?? 'Centro histórico de Florianópolis'}
        </p>
        <p className="lab-eyebrow">
          Vias e pontos OSM · volumes aproximados
        </p>
      </div>
      <p
        className="lab-world-notice"
        role="status"
        aria-label="Estado da exploração"
      >
        {player?.boundary
          ? 'Limite temporário deste recorte. Volte para a área de teste; não é uma regra definitiva.'
          : player?.collision?.startsWith('stream/')
            ? 'Próxima região indisponível. Aguarde o carregamento; em caso de falha, tente novamente no Laboratório.'
            : player?.collision
              ? `Obstáculo · ${snapshot?.collisionName ?? 'objeto do cenário'}`
              : player?.groundBlock
                ? player.groundBlock === 'slope'
                  ? 'Inclinação acima do limite desta modalidade. Contorne a área.'
                  : 'Desnível alto demais para esta modalidade. Procure uma passagem.'
                : snapshot?.transport?.mode==='car'?'W acelera · S freia · A/D dirige · Shift+S ré · E sai':snapshot?.transport?.mode === 'bicycle'
                  ? 'W/↑ pedala · S/↓ freia · A/D dirige · Shift+S recua · E desmonta'
                  : 'WASD / setas · Shift para correr · E bicicleta · arraste para orbitar'}
      </p>
    </aside>
  )
}
