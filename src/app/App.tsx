import { lazy, Suspense } from 'react'
const WorldMap=lazy(()=>import('../features/map/WorldMap').then((module)=>({default:module.WorldMap})))
const GraphicsLab=lazy(()=>import('../features/graphics-lab/GraphicsLab').then((module)=>({default:module.GraphicsLab})))

export function App() {
  return (
    <main aria-label="Trevvos GTA">
      <Suspense fallback={<p role="status">Carregando experiência…</p>}>
        {window.location.pathname==='/graphics-lab'?<GraphicsLab/>:<WorldMap />}
      </Suspense>
    </main>
  )
}
