import {expect,test} from '@playwright/test'
import {mkdir} from 'node:fs/promises'

test.use({launchOptions:{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}})
test('walk and run the V2 scene with real keyboard input and switch camera without teleporting',async({page})=>{
  test.setTimeout(180_000)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  // Explicit public low-quality profile for the software renderer, not a physics override.
  await page.goto('/praca-xv-v2/explore?quality=low')
  await expect(page.getByRole('heading',{name:'Summer Floripa · exploração a pé'})).toBeVisible()
  await expect(page.getByLabel('Qualidade da exploração')).toHaveValue('low')
  await expect(page.getByLabel('Estado da exploração')).toHaveText('Personagem pronto',{timeout:90000})
  const minimap=page.getByRole('img',{name:'Minimapa geográfico da Praça XV'})
  await expect(minimap).toBeVisible()
  const marker=page.getByTestId('minimap-player')
  await expect(marker).toHaveCount(1)
  const originalMarker=await marker.getAttribute('transform')
  await page.getByLabel('Ponto de interesse',{exact:true}).selectOption('way/131337293')
  await expect(page.getByText('em linha reta até a referência.',{exact:false})).toBeVisible()
  const canvas=page.getByLabel('Terreno tridimensional da Praça XV')
  await expect(canvas).toBeVisible()
  await page.getByRole('button',{name:'Controlar personagem'}).click()
  await expect(canvas).toBeFocused()
  await page.keyboard.down('w')
  try{
    await expect.poll(async()=>Number(await page.getByLabel('Distância percorrida').textContent()),{timeout:45000}).toBeGreaterThan(1)
  }finally{await page.keyboard.up('w');console.log('walk diagnostics:',await page.getByLabel('Exploração a pé').innerText())}
  await expect(marker).not.toHaveAttribute('transform',originalMarker!)
  const before=Number(await page.getByLabel('Distância percorrida').textContent())
  await page.keyboard.down('Shift');await page.keyboard.down('w')
  try{
    await expect.poll(async()=>Number(await page.getByLabel('Distância percorrida').textContent()),{timeout:45000}).toBeGreaterThan(before+2)
    await expect(page.getByLabel('Animação atual')).toHaveText('run',{timeout:15000})
  }finally{await page.keyboard.up('w');await page.keyboard.up('Shift');console.log('run diagnostics:',await page.getByLabel('Exploração a pé').innerText())}
  await page.getByRole('button',{name:'Câmera livre'}).click()
  const position=await page.getByLabel('Posição do personagem').textContent()
  await mkdir('test-results/v2-first-art',{recursive:true})
  await canvas.screenshot({path:'test-results/v2-first-art/exploration-free.png'})
  await page.getByRole('button',{name:'Controlar personagem'}).click()
  await expect(page.getByLabel('Posição do personagem')).toHaveText(position!)
  await expect(canvas).toBeFocused()
  await canvas.screenshot({path:'test-results/v2-first-art/exploration-player.png'})
  await minimap.screenshot({path:'test-results/v2-first-art/minimap.png'})
  await page.screenshot({path:'test-results/v2-first-art/integrated-exploration.png'})
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('mount and ride the V2 bicycle with real keyboard input',async({page})=>{
  test.setTimeout(180_000)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('/praca-xv-v2/explore?quality=low')
  await expect(page.getByLabel('Estado da exploração')).toHaveText('Personagem pronto',{timeout:90000})
  const canvas=page.getByLabel('Terreno tridimensional da Praça XV')
  await page.getByRole('button',{name:'Controlar personagem'}).click()
  await expect(canvas).toBeFocused()
  await expect(page.getByTestId('minimap-bicycle')).toBeVisible()
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText('Bicicleta')
  await page.keyboard.down('w')
  try{
    await expect.poll(async()=>Number(await page.getByLabel('Distância percorrida').textContent()),{timeout:45000}).toBeGreaterThan(1)
  }finally{await page.keyboard.up('w')}
  await mkdir('test-results/v2-first-art',{recursive:true})
  await canvas.screenshot({path:'test-results/v2-first-art/bicycle-v216.png'})
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText('A pé',{timeout:45000})
  await expect(page.getByTestId('minimap-bicycle')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('select and ride the scooter without moving the parked bicycle',async({page})=>{
  test.setTimeout(180_000)
  await page.goto('/praca-xv-v2/explore?quality=low')
  await expect(page.getByLabel('Estado da exploração')).toHaveText('Personagem pronto',{timeout:90000})
  const bike=page.getByTestId('minimap-bicycle')
  await expect(bike).toBeVisible()
  const position=await bike.locator('circle').getAttribute('cx')
  await page.getByRole('button',{name:'Montar patinete'}).click()
  await expect(page.getByLabel('Modo de transporte')).toHaveText('Patinete')
  await expect(page.getByTestId('minimap-scooter')).toHaveCount(0)
  const canvas=page.getByLabel('Terreno tridimensional da Praça XV')
  await expect(canvas).toBeFocused()
  await page.keyboard.down('w')
  try{
    await expect.poll(async()=>Number(await page.getByLabel('Distância percorrida').textContent()),{timeout:45000}).toBeGreaterThan(.5)
  }finally{await page.keyboard.up('w')}
  await mkdir('test-results/v2-first-art',{recursive:true})
  await canvas.screenshot({path:'test-results/v2-first-art/scooter-v217.png'})
  await page.keyboard.press('e')
  await expect(page.getByLabel('Modo de transporte')).toHaveText('A pé',{timeout:45000})
  await expect(bike.locator('circle')).toHaveAttribute('cx',position!)
  await expect(page.getByTestId('minimap-scooter')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})
