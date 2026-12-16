import { lazy, Suspense } from 'react'
const WorldMap=lazy(()=>import('../features/map/WorldMap').then((module)=>({default:module.WorldMap})))
const GraphicsLab=lazy(()=>import('../features/graphics-lab/GraphicsLab').then((module)=>({default:module.GraphicsLab})))

const BridgeLab=lazy(()=>import('../features/city/BridgeLab').then(module=>({default:module.BridgeLab})))

const PracaV2=lazy(()=>import('../features/praca-v2/PracaV2').then((module)=>({default:module.PracaV2})))

const TerrainV2=lazy(()=>import('../features/praca-v2/TerrainV2').then((module)=>({default:module.TerrainV2})))

const PracaV2Play=lazy(()=>import('./PracaV2Play').then(module=>({default:module.PracaV2Play})))

const GeographicEditor=lazy(()=>import('../features/praca-v2/GeographicEditor').then(module=>({default:module.GeographicEditor})))

export function App() {
  return (
    <main aria-label="Trevvos GTA">
      <Suspense fallback={<p role="status">Carregando experiência…</p>}>
        {window.location.pathname.replace(/\/$/,'')==='/praca-xv-v2/editor'?<GeographicEditor/>:window.location.pathname.replace(/\/$/,'')==='/praca-xv-v2/explore'?<PracaV2Play/>:window.location.pathname.replace(/\/$/,'')==='/praca-xv-v2/preview'?<TerrainV2 art/>:window.location.pathname.replace(/\/$/,'')==='/praca-xv-v2/terrain'?<TerrainV2/>:window.location.pathname==='/praca-xv-v2'||window.location.pathname==='/praca-xv-v2/'?<PracaV2/>:window.location.pathname.replace(/\/$/,'')==='/summer-floripa/bridge'?<BridgeLab/>:window.location.pathname.replace(/\/$/,'')==='/summer-floripa'?<GraphicsLab city/>:window.location.pathname==='/graphics-lab'?<GraphicsLab/>:<WorldMap />}
      </Suspense>
    </main>
  )
}
