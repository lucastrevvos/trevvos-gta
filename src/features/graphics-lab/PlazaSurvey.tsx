import { useMemo } from 'react'
import { localPoints, type LabData, type Point } from './geography'
import { plazaRings } from './plazaLandscape'
import { insideRing } from './physics'

const names: Record<string, string> = {
  'way/131337293': 'Catedral',
  'way/150819853': 'Palácio',
  'way/673893585': 'Banca',
  'way/673893584': 'Floricultura',
  'way/985862702': 'Posto PM',
  'way/673893583': 'Monumento',
  'node/5711754286': 'Figueira',
  'node/6310957845': 'Cruz e Souza',
  'node/6310957846': 'Victor Meirelles',
  'node/6310957847': 'José Boiteux',
  'node/6310957848': 'Jerônimo Coelho',
  'way/673890683': 'Área de feira'
}
const toPath = (p: Point[]) => p.map((v, i) =>
  `${i ? 'L' : 'M'}${v.x.toFixed(2)},${v.z.toFixed(2)}`).join(' ')

export function PlazaSurvey({ data, player }: { data: LabData | null; player?: Point }) {
  const map = useMemo(() => {
    if (!data) return null
    const plaza = plazaRings(data)[0]
    if (!plaza) return null
    const paths: { id: string; d: string }[] = []
    const objects: { id: string; name: string; p: Point; d?: string; tree: boolean }[] = []
    for (const f of data.geography.features) {
      const geo = f.geometry
      if (geo.type === 'LineString' && f.tags.highway) {
        const ps = localPoints(data, geo.coordinates)
        if (ps.some((p) => p.x > -110 && p.x < 105 && p.z > -155 && p.z < 95))
          paths.push({ id: f.id, d: toPath(ps) })
      }
      if (geo.type === 'Point') {
        const p = localPoints(data, [geo.coordinates])[0]
        if (names[f.id] || (f.tags.natural === 'tree' && insideRing(p, plaza)))
          objects.push({ id: f.id, name: names[f.id] || 'Árvore OSM', p, tree: f.tags.natural === 'tree' })
      }
      if (geo.type === 'Polygon' && names[f.id]) {
        const ps = localPoints(data, geo.coordinates[0])
        const p = {
          x: (Math.min(...ps.map((p) => p.x)) + Math.max(...ps.map((p) => p.x))) / 2,
          z: (Math.min(...ps.map((p) => p.z)) + Math.max(...ps.map((p) => p.z))) / 2
        }
        objects.push({ id: f.id, name: names[f.id], p, d: toPath(ps) + ' Z', tree: false })
      }
    }
    return { plaza: toPath(plaza) + ' Z', paths, objects }
  }, [data])
  if (!map) return <p>Carregando a geometria da praça…</p>
  return (
    <div>
      <p>Planta de conferência · norte para cima · metros locais.</p>
      <svg role="img" aria-label="Planta espacial da Praça XV a partir do OSM" viewBox="-110 -155 215 250" width="100%" style={{ maxHeight: 350, background: '#172627', borderRadius: 8 }}>
        <path d={map.plaza} fill="#414f45" stroke="#aabfa8" strokeWidth="0.9" />
        {map.paths.map(({ id, d }) => <path key={id} d={d} fill="none" stroke="#aaa89b" strokeWidth="0.7" />)}
        {map.objects.map((o, i) => (
          <g key={o.id}>
            <title>{o.name} · {o.id}</title>
            {o.d ? <path d={o.d} fill="#b98a52" fillOpacity="0.65" stroke="#f1c78c" strokeWidth="0.7" /> :
              <circle cx={o.p.x} cy={o.p.z} r={o.tree ? 1.7 : 1.3} fill={o.tree ? '#98d39b' : '#f1c78c'} />}
            <text x={o.p.x + 2} y={o.p.z - 2} fontSize="3.6" fill="#ffffff">{i + 1}</text>
          </g>
        ))}
        {player && <circle cx={player.x} cy={player.z} r="2.2" fill="#73cbff" stroke="#fff" strokeWidth="0.6"><title>Jogador</title></circle>}
        <path d="M-101,-136 V-148 L-104,-144 M-101,-148 L-98,-144" fill="none" stroke="white" strokeWidth="0.7" />
        <text x="-104" y="-150" fill="white" fontSize="4">N</text>
        <path d="M-100,85 h20 M-100,83 v4 M-80,83 v4" stroke="white" strokeWidth="0.6" />
        <text x="-100" y="81" fill="white" fontSize="3.5">20 m</text>
      </svg>
      <ol>
        {map.objects.map((o) => <li key={o.id}>{o.name} · <a href={`https://www.openstreetmap.org/${o.id}`} target="_blank" rel="noreferrer">{o.id}</a></li>)}
      </ol>
      <p>Azul: jogador. Verde: árvore cadastrada. Ocre: ponto ou footprint cadastrado. Somente feições residentes; posições OSM não equivalem a levantamento cadastral atual.</p>
      <p>Árvores, bancos, postes e canteiros sem coordenadas não são preenchidos por distribuição aleatória.</p>
    </div>
  )
}
