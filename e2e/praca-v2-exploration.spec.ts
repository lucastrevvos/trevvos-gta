import {expect,test} from '@playwright/test'
import {mkdir} from 'node:fs/promises'

test.use({launchOptions:{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}})
test('walk and run the V2 scene with real keyboard input and switch camera without teleporting',async({page})=>{
  test.setTimeout(180_000)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('/praca-xv-v2/explore')
  await expect(page.getByRole('heading',{name:'Summer Floripa · exploração a pé'})).toBeVisible()
  await expect(page.getByLabel('Estado da exploração')).toHaveText('Personagem pronto',{timeout:90000})
  const canvas=page.getByLabel('Terreno tridimensional da Praça XV')
  await expect(canvas).toBeVisible()
  await page.getByRole('button',{name:'Controlar personagem'}).click()
  await expect(canvas).toBeFocused()
  await page.keyboard.down('w')
  try{
    await expect.poll(async()=>Number(await page.getByLabel('Distância percorrida').textContent()),{timeout:45000}).toBeGreaterThan(1)
  }finally{await page.keyboard.up('w')}
  const before=Number(await page.getByLabel('Distância percorrida').textContent())
  await page.keyboard.down('Shift');await page.keyboard.down('w')
  try{
    await expect.poll(async()=>Number(await page.getByLabel('Distância percorrida').textContent()),{timeout:45000}).toBeGreaterThan(before+2)
    await expect(page.getByLabel('Animação atual')).toHaveText('run',{timeout:15000})
  }finally{await page.keyboard.up('w');await page.keyboard.up('Shift')}
  await page.getByRole('button',{name:'Câmera livre'}).click()
  const position=await page.getByLabel('Posição do personagem').textContent()
  await mkdir('test-results/v2-first-art',{recursive:true})
  await canvas.screenshot({path:'test-results/v2-first-art/exploration-free.png'})
  await page.getByRole('button',{name:'Controlar personagem'}).click()
  await expect(page.getByLabel('Posição do personagem')).toHaveText(position!)
  await expect(canvas).toBeFocused()
  await canvas.screenshot({path:'test-results/v2-first-art/exploration-player.png'})
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(errors).toEqual([])
})
