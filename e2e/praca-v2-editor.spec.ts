import {expect,test} from '@playwright/test'
import {mkdir} from 'node:fs/promises'

test('geographic editor draws and exports a proposal without changing the game',async({page})=>{
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('/praca-xv-v2/editor')
  await expect(page.getByRole('heading',{name:'Trevvos Geographic Editor'})).toBeVisible()
  await page.getByRole('button',{name:'Desenhar árvore',exact:true}).click()
  await page.getByLabel('Planta editável da Praça XV').click()
  await page.getByLabel('Nome',{exact:true}).fill('Árvore de teste')
  await page.getByLabel('Fonte do objeto').fill('Referência sintética de teste')
  await page.getByLabel('Data de observação').fill('2026-12-16')
  await page.getByRole('button',{name:'Salvar proposta'}).click()
  await expect(page.getByRole('heading',{name:'Inventário de propostas (1)'})).toBeVisible()
  const downloadPromise=page.waitForEvent('download')
  await page.getByRole('button',{name:'Exportar JSON'}).click()
  const download=await downloadPromise
  expect(download.suggestedFilename()).toBe('praca-xv-inventario-v1.json')
  await mkdir('test-results/v2-first-art',{recursive:true})
  const file='test-results/v2-first-art/editor-inventory-fixture.json'
  await download.saveAs(file)
  await page.reload()
  await page.getByLabel('Importar inventário').setInputFiles(file)
  await expect(page.getByRole('button',{name:'Árvore de teste · pending'})).toBeVisible()
  await page.screenshot({path:'test-results/v2-first-art/geographic-editor.png'})
  expect(errors).toEqual([])
})
