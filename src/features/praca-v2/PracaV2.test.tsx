import { readFile } from 'node:fs/promises'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { PracaV2 } from './PracaV2'
import survey from './survey.json'

test('survey keeps actual IDs, original coordinates and deterministic local scale', () => {
  expect(new Set(survey.records.map(r=>r.id)).size).toBe(survey.records.length)
  expect(survey.records.filter(r=>r.category==='tree'&&r.inside)).toHaveLength(4)
  const figueira = survey.records.find(r=>r.id==='node/5711754286')!
  expect(figueira.geometry).toEqual([-48.549814,-27.5975702])
  expect(figueira.anchor[0]).toBeCloseTo(-6.32,1)
  expect(figueira.anchor[1]).toBeCloseTo(7.78,1)
  expect(survey.records.find(r=>r.id==='way/673893585')?.type).toBe('Polygon')
  expect(survey.records.every(r=>r.paths.flat().every(p=>p.every(Number.isFinite)))).toBe(true)
})
test('selects named real features and makes gaps explicit without a WebGL scene', () => {
  render(<PracaV2 />)
  expect(screen.getByRole('img',{name:'Planta georreferenciada da Praça XV'})).toBeInTheDocument()
  fireEvent.change(screen.getByRole('searchbox'),{target:{value:'Velha Figueira'}})
  const list=screen.getByLabelText('Inventário cartográfico')
  fireEvent.click(within(list).getByRole('button',{name:/node\/5711754286/}))
  expect(within(screen.getByLabelText('Elemento selecionado')).getByText('Velha Figueira')).toBeInTheDocument()
  expect(within(screen.getByLabelText('Elemento selecionado')).getByRole('link')).toHaveAttribute('href','https://www.openstreetmap.org/node/5711754286')
  fireEvent.click(screen.getByRole('checkbox',{name:'Árvores'}))
  expect(within(list).queryByRole('button',{name:/node\/5711754286/})).toBeNull()
  expect(within(list).getByRole('button',{name:/way\/673893584/})).toBeInTheDocument()
  expect(screen.getByText('ACEITE ESPACIAL PENDENTE')).toBeInTheDocument()
})

test('exports exact original geometries for external GIS comparison', async () => {
  const exported = JSON.parse(await readFile('public/data/praca-xv-v2.geojson', 'utf8'))
  expect(exported.type).toBe('FeatureCollection')
  expect(exported.license).toBe('ODbL-1.0')
  expect(exported.features).toHaveLength(survey.records.length)
  for (const [i, record] of survey.records.entries()) {
    expect(exported.features[i].id).toBe(record.id)
    expect(exported.features[i].geometry).toEqual({type:record.type, coordinates:record.geometry})
    expect(exported.features[i].properties.intersects_plaza).toBe(record.inside)
  }
  expect(survey.records.find(r=>r.id==='way/985862702')?.inside).toBe(false)
  expect(survey.records.filter(r=>r.category==='garden'&&r.inside)).toHaveLength(0)
})
