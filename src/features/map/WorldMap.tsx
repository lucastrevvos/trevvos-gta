import { useEffect, useRef, useState } from 'react'
import 'maplibre-gl/dist/maplibre-gl.css'
import { INITIAL_LOCATION_NAME, INITIAL_MAP_VIEW, type MapView } from './mapConfig'
import { mountMap, type MapStatus } from './mapSession'
import type { BuildingHeight } from './buildings3d'
import type { BuildingCoverage, Map3DControls, MapMode, TerrainState } from './map3dSession'
import { renderProfile } from './terrain'
import { CHARACTER_CONFIG, type CharacterControls, type CharacterGround } from './character/characterConfig'
import { createCharacterState, MOVEMENT_CONFIG } from './character/characterMotion'
import { GameHud } from './hud/GameHud'
import type { CameraMode } from './character/followCamera'
import './worldMap.css'

interface WorldMapProps {
  initialView?: MapView
  locationName?: string
}

export function WorldMap({ initialView = INITIAL_MAP_VIEW, locationName = INITIAL_LOCATION_NAME }: WorldMapProps) {
  const key = `${initialView.longitude}/${initialView.latitude}/${initialView.zoom}/${initialView.bearing}`
  return <MapSession key={key} initialView={initialView} locationName={locationName} />
}

function MapSession({ initialView, locationName }: Required<WorldMapProps>) {
  const container = useRef<HTMLDivElement>(null)
  const experimentPanel = useRef<HTMLDetailsElement>(null)
  const [status, setStatus] = useState<MapStatus>('loading')
  const [view, setView] = useState(initialView)
  const [attempt, setAttempt] = useState(0)
  const controls = useRef<Map3DControls | null>(null)
  const [mode, setMode] = useState<MapMode>('2d')
  const [coverage, setCoverage] = useState<BuildingCoverage>('off')
  const [terrain, setTerrain] = useState<TerrainState>({ status: 'off', elevation: null })
  const [building, setBuilding] = useState<BuildingHeight | null>(null)
  const characterControls = useRef<CharacterControls | null>(null)
  const [characterStatus, setCharacterStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [characterGround, setCharacterGround] = useState<CharacterGround>({ kind: 'pending', elevation: null })
  const [characterState, setCharacterState] = useState(() => createCharacterState(CHARACTER_CONFIG))
  const [characterControl, setCharacterControl] = useState(false)
  const [cameraMode, setCameraMode] = useState<CameraMode>('free')
  const [roads, setRoads] = useState<string[]>([])
  const [minimap, setMinimap] = useState(true)
  const minimapPreference = useRef(true)
  const [profile] = useState(() => renderProfile(window.innerWidth, window.devicePixelRatio || 1,
    window.matchMedia?.('(pointer: coarse)').matches ?? false))
  const { longitude, latitude, zoom, bearing } = initialView

  useEffect(() => {
    if (!container.current) return
    return mountMap(container.current, { longitude, latitude, zoom, bearing }, {
      onStatus: setStatus, onView: setView,
      onController: (controller) => { controls.current = controller },
      onCoverage: setCoverage, onTerrain: setTerrain, onBuilding: setBuilding,
      onCharacterStatus: setCharacterStatus, onCharacterGround: setCharacterGround,
      onCharacterState: setCharacterState, onCharacterControl: setCharacterControl,
      onCameraMode: setCameraMode, onMinimapRoads: setRoads,
      onCharacterController: (controller) => { characterControls.current = controller; controller?.setMinimap(minimapPreference.current) },
    })
  }, [longitude, latitude, zoom, bearing, attempt])

  function retry() {
    setStatus('loading')
    setMode('2d')
    setCoverage('off')
    setTerrain({ status: 'off', elevation: null })
    setBuilding(null)
    setCharacterStatus('loading')
    setCharacterGround({ kind: 'pending', elevation: null })
    setCharacterControl(false)
    setCameraMode('free')
    setRoads([])
    setAttempt((previous) => previous + 1)
  }

  function changeMode(next: MapMode) {
    characterControls.current?.setControl(false)
    if (!controls.current?.setMode(next)) return
    setMode(next)
    if (next === '2d') setTerrain({ status: 'off', elevation: null })
  }

  function inspectCharacter() {
    if (characterStatus !== 'ready') return
    changeMode('3d')
    if (characterControls.current?.focus() && profile.mobile && experimentPanel.current) {
      experimentPanel.current.open = false
    }
  }

  function toggleCharacterControl() {
    if (characterControl) { characterControls.current?.setControl(false); return }
    changeMode('3d')
    characterControls.current?.setControl(true)
    if (experimentPanel.current) experimentPanel.current.open = false
  }

  function changeCamera(next: CameraMode) {
    characterControls.current?.setCamera(next)
    container.current?.querySelector('canvas')?.focus({ preventScroll: true })
  }

  return (
    <section className={`world-map${characterControl ? ' character-control-active' : ''}`} aria-label="Explorar mapa geográfico">
      <div ref={container} className="map-canvas" />
      <header className="map-heading">
        <p className="map-kicker">Trevvos GTA <span>/</span> Mundo aberto</p>
        <h1>{locationName}</h1>
        <p className="map-subtitle">Explore a cidade. Encontre seu caminho.</p>
        <a className="graphics-lab-entry" href="/graphics-lab">Abrir Graphics Lab →</a>
      </header>

      {status === 'error' ? (
        <div className="map-feedback map-error" role="alert">
          <strong>Não foi possível carregar todos os dados do mapa.</strong>
          <p>Verifique sua conexão e o suporte a WebGL do navegador.</p>
          <button type="button" onClick={retry}>Tentar novamente</button>
        </div>
      ) : (
        <p className="map-feedback map-status" role="status" aria-label="Estado do mapa">
          <span className={`status-dot ${status}`} aria-hidden="true" />
          {status === 'loading' ? 'Carregando mapa…' : 'Mapa carregado'}
        </p>
      )}

      <details ref={experimentPanel} className="map-experiment">
        <summary aria-label="Configurações de mapa e personagem">Visão 2D / 3D</summary>
        <p><a href="/graphics-lab">Graphics Lab · comparar renderizadores</a></p>
        <div role="group" aria-label="Modo de visualização" className="map-mode-buttons">
          <button type="button" aria-pressed={mode === '2d'} onClick={() => changeMode('2d')} disabled={status === 'loading'}>Mapa 2D</button>
          <button type="button" aria-pressed={mode === '3d'} onClick={() => changeMode('3d')} disabled={status === 'loading'}>Edifícios 3D</button>
        </div>
        <label className="pitch-control">
          Inclinação <output aria-label="Inclinação atual">{(view.pitch ?? 0).toFixed(0)}°</output>
          <input aria-label="Inclinação da câmera" type="range" min="0" max={profile.maxPitch}
            value={view.pitch ?? 0} disabled={mode !== '3d'}
            onChange={(event) => { characterControls.current?.setCamera('free'); controls.current?.setPitch(Number(event.target.value)) }} />
        </label>
        <label className="terrain-toggle">
          <input type="checkbox" disabled={mode !== '3d'}
            checked={terrain.status === 'ready' || terrain.status === 'loading'}
            onChange={(event) => controls.current?.setTerrain(event.target.checked)} />
          Relevo experimental
        </label>
        <p className="experiment-note">{profile.mobile ? 'Perfil leve: resolução e inclinação limitadas.' : 'Experimento geográfico, sem fidelidade de levantamento.'}</p>
        <p role="status" aria-label="Estado do relevo" className="experiment-note">
          {terrain.status === 'ready' ? `Relevo ativo · DEM aprox. ${terrain.elevation?.toFixed(0)} m no centro` :
            terrain.status === 'loading' ? 'Carregando relevo…' :
              terrain.status === 'unavailable' ? 'Relevo indisponível. Base plana preservada.' : 'Relevo desligado · base plana'}
        </p>
        <section className="character-controls" aria-label="Personagem virtual">
          <p className="character-title">Personagem · {CHARACTER_CONFIG.place}</p>
          <p role="status" aria-label="Estado do personagem">
            {characterStatus === 'ready' ? 'Personagem pronto · 1,75 m' :
              characterStatus === 'loading' ? 'Carregando personagem…' : 'Personagem indisponível. O mapa continua disponível.'}
          </p>
          <button type="button" onClick={inspectCharacter} disabled={characterStatus !== 'ready'}>Centralizar personagem</button>
          <button type="button" onClick={toggleCharacterControl} disabled={characterStatus !== 'ready'} aria-pressed={characterControl}>Controlar personagem</button>
          <p className="experiment-note">WASD ou setas com o mapa em foco. Direção relativa à câmera · {MOVEMENT_CONFIG.speedMetersPerSecond.toFixed(1)} m/s. Esc devolve o teclado ao mapa.</p>
          <p className="experiment-note">Movimento virtual, sem GPS e sem colisões com edifícios. O recorte da praça é temporário e será revisto.</p>
          {characterStatus === 'error' ? <button type="button" onClick={() => characterControls.current?.retry()}>Recarregar personagem</button> : null}
          {characterStatus === 'ready' ? (
            <p role="status" aria-label="Solo do personagem" className="experiment-note">
              {characterGround.kind === 'pending' ? 'Aguardando relevo sob o personagem…' :
                characterGround.kind === 'terrain' ? `Pés no DEM aprox. ${characterGround.elevation?.toFixed(1)} m` : 'Pés na base plana · sem DEM'}
            </p>
          ) : null}
        </section>
        <label className="terrain-toggle minimap-toggle">
          <input type="checkbox" checked={minimap} onChange={(event) => {
            const enabled = event.target.checked
            minimapPreference.current = enabled
            setMinimap(enabled)
            characterControls.current?.setMinimap(enabled)
          }} />
          Minimapa simplificado
        </label>
        <p className="experiment-note">Vias já carregadas, norte para cima. Sem segundo mapa ou renderer.</p>
      </details>

      <GameHud state={characterState} active={characterControl} cameraMode={cameraMode} roads={roads} minimap={minimap}
        onCamera={changeCamera} onExit={() => characterControls.current?.setControl(false)} />

      <aside className="map-readout" aria-label="Navegação do mapa">
        <p className="readout-label">Coordenadas virtuais</p>
        <output aria-label="Posição do mapa">{view.latitude.toFixed(7)} / {view.longitude.toFixed(7)}</output>
        <div className="camera-readout">
          <span>Zoom <output aria-label="Zoom do mapa">{view.zoom.toFixed(1)}</output></span>
          <span>Direção <output aria-label="Rotação do mapa">{view.bearing.toFixed(0)}°</output></span>
        </div>
        {mode === '3d' ? (
          <div className="building-readout">
            <p role="status" aria-label="Cobertura 3D">
              {coverage === 'available' ? 'Edifícios disponíveis nesta vista.' :
                coverage === 'zoom' ? 'Aproxime o mapa para ver edifícios.' :
                  coverage === 'loading' ? 'Verificando edifícios…' : 'Sem edifícios nesta vista. Mapa base preservado.'}
            </p>
            <p>Azul: altura do provedor, pode ser estimada.<br />Âmbar: estimativa local de 6 m.</p>
            {building ? (
              <p aria-label="Edificação selecionada">Altura: {building.height.toFixed(1)} m · base: {building.base.toFixed(1)} m.<br />
                {building.estimatedLocally ? 'Estimativa local; altura ausente nos dados.' : 'Altura do provedor; medição ou estimativa não distinguível.'}
              </p>
            ) : <p>Clique em um edifício para consultar a altura.</p>}
          </div>
        ) : null}
        <details>
          <summary>Como navegar</summary>
          <p>Arraste para mover. Use + / − ou a roda para o zoom.</p>
          <p>Para girar, arraste com o botão direito ou use dois dedos na tela.</p>
          <p>Com o mapa em foco: setas movem, + / − ajustam o zoom e Shift + ← / → giram.</p>
          <p>No modo 3D: arraste com botão direito na vertical ou use o controle de inclinação.</p>
        </details>
      </aside>

      <footer className="map-attribution" aria-label="Fontes cartográficas">
        <a href="https://openfreemap.org/">OpenFreeMap</a>
        <span aria-hidden="true"> · </span>
        <a href="https://www.openmaptiles.org/">© OpenMapTiles</a>
        <span aria-hidden="true"> · </span>
        <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>
        <span aria-hidden="true"> · </span>
        <a href="/terrain-attribution.html">Relevo: Mapzen / provedores</a>
      </footer>
    </section>
  )
}
