import { TerrainV2 } from '../features/praca-v2/TerrainV2'
import { mountPracaV2Explorer } from './pracaV2Exploration'
export function PracaV2Play(){
  return <TerrainV2 art mountExplorer={mountPracaV2Explorer}/>
}
