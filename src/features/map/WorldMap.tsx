import { useEffect, useRef, useState } from 'react'
import 'maplibre-gl/dist/maplibre-gl.css'
import { INITIAL_LOCATION_NAME, INITIAL_MAP_VIEW, type MapView } from './mapConfig'
import { mountMap, type MapStatus } from './mapSession'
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
  const [status, setStatus] = useState<MapStatus>('loading')
  const [view, setView] = useState(initialView)
  const [attempt, setAttempt] = useState(0)
  const { longitude, latitude, zoom, bearing } = initialView

  useEffect(() => {
    if (!container.current) return
    return mountMap(container.current, { longitude, latitude, zoom, bearing }, {
      onStatus: setStatus, onView: setView,
    })
  }, [longitude, latitude, zoom, bearing, attempt])

  function retry() {
    setStatus('loading')
    setAttempt((previous) => previous + 1)
  }

  return (
    <section className="world-map" aria-label="Explorar mapa geográfico">
      <div ref={container} className="map-canvas" />
      <header className="map-heading">
        <p className="map-kicker">Trevvos GTA <span>/</span> Mundo aberto</p>
        <h1>{locationName}</h1>
        <p className="map-subtitle">Explore a cidade. Encontre seu caminho.</p>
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

      <aside className="map-readout" aria-label="Navegação do mapa">
        <p className="readout-label">Coordenadas virtuais</p>
        <output aria-label="Posição do mapa">{view.latitude.toFixed(4)} / {view.longitude.toFixed(4)}</output>
        <div className="camera-readout">
          <span>Zoom <output aria-label="Zoom do mapa">{view.zoom.toFixed(1)}</output></span>
          <span>Direção <output aria-label="Rotação do mapa">{view.bearing.toFixed(0)}°</output></span>
        </div>
        <details>
          <summary>Como navegar</summary>
          <p>Arraste para mover. Use + / − ou a roda para o zoom.</p>
          <p>Para girar, arraste com o botão direito ou use dois dedos na tela.</p>
          <p>Com o mapa em foco: setas movem, + / − ajustam o zoom e Shift + ← / → giram.</p>
        </details>
      </aside>

      <footer className="map-attribution" aria-label="Fontes cartográficas">
        <a href="https://openfreemap.org/">OpenFreeMap</a>
        <span aria-hidden="true"> · </span>
        <a href="https://www.openmaptiles.org/">© OpenMapTiles</a>
        <span aria-hidden="true"> · </span>
        <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>
      </footer>
    </section>
  )
}
