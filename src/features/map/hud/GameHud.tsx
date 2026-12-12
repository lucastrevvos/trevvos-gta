import type { CharacterState } from '../character/characterMotion'
import type { CameraMode } from '../character/followCamera'
import { compassDirection, minimapPoint, MINIMAP, MINIMAP_BOUNDS } from './minimap'

interface HudProps {
  state: CharacterState
  active: boolean
  cameraMode: CameraMode
  roads: string[]
  minimap: boolean
  onCamera: (mode: CameraMode) => void
  onExit: () => void
}
export function GameHud({ state, active, cameraMode, roads, minimap, onCamera, onExit }: HudProps) {
  const point = minimapPoint(state.longitude, state.latitude)
  const half = MINIMAP.spanMeters / 2
  return <>
    {active ? <div className="game-camera-controls" role="group" aria-label="Câmera do jogador">
      <button type="button" aria-pressed={cameraMode === 'follow'} onClick={() => onCamera('follow')}>Acompanhar</button>
      <button type="button" aria-pressed={cameraMode === 'free'} onClick={() => onCamera('free')}>Câmera livre</button>
      <button type="button" onClick={onExit}>Sair do controle</button>
    </div> : null}
    <aside className={`game-hud${active ? ' active' : ''}${minimap ? ' with-minimap' : ''}`} aria-label="HUD do jogador">
      {active && minimap ? <div className="hud-minimap">
        <svg role="img" aria-label="Minimapa simplificado da área" viewBox={`${point.x - half} ${point.y - half} ${MINIMAP.spanMeters} ${MINIMAP.spanMeters}`}>
          <title>Vias carregadas, personagem e limite temporário. Norte para cima.</title>
          <g className="minimap-roads">{roads.map((path) => <path key={path} d={path} />)}</g>
          <rect className="minimap-boundary" {...MINIMAP_BOUNDS} />
          <g transform={`translate(${point.x} ${point.y}) rotate(${state.headingDegrees})`}>
            <circle r="6" className="minimap-halo" />
            <path d="M0,-5 L3.5,4 L0,2 L-3.5,4 Z" className="minimap-player" />
          </g>
        </svg>
        <span className="minimap-north" aria-hidden="true">N ↑</span>
        <span className="minimap-scale">120 m · {roads.length ? 'vias locais' : 'vias sem dados'}</span>
      </div> : null}
      <div className="hud-information">
        <p role="status" aria-label="Estado do movimento" className="hud-state">{active ? 'Controle do personagem ativo' : 'Navegação do mapa'} · {state.animation === 'walk' ? 'Caminhando' : 'Parado'}</p>
        {active ? <>
          <div className="hud-telemetry">
            <div><span>Ritmo</span><output aria-label="Velocidade do personagem">{state.speedMetersPerSecond.toFixed(1)} <small>m/s</small></output></div>
            <div><span>Orientação</span><output aria-label="Direção do personagem">{compassDirection(state.headingDegrees)} · {state.headingDegrees.toFixed(0)}°</output></div>
          </div>
          <div className="hud-mission"><span>Missões</span><p>Nenhuma missão ativa</p></div>
          <p className="hud-help">WASD / setas · Esc para sair</p>
        </> : <output className="hud-idle-heading" aria-label="Direção do personagem">{state.headingDegrees.toFixed(0)}°</output>}
        <output className="visually-hidden" aria-label="Posição do personagem">{state.latitude.toFixed(7)} / {state.longitude.toFixed(7)}</output>
      </div>
      {active && state.atBoundary ? <p role="status" aria-label="Limite temporário de exploração" className="hud-boundary-notice">
        <strong>Limite temporário do protótipo</strong>
        {minimap ? 'Volte para a área tracejada. ' : 'Use a direção oposta para voltar à área de teste. '}
        Este recorte será revisto; não é uma barreira física nem uma regra definitiva.
      </p> : null}
    </aside>
  </>
}
