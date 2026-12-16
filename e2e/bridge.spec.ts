import {expect,test} from '@playwright/test'
import {mkdir} from 'node:fs/promises'

test.use({launchOptions:{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}})
test('isolated bridge driving starts, moves and can restart',async({page})=>{
  test.setTimeout(90000)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('/summer-floripa/bridge')
  await expect(page.getByText('Ponte pronta',{exact:true})).toBeVisible({timeout:45000})
  const canvas=page.getByLabel('Tabuleiro dirigível da Ponte Hercílio Luz')
  await page.getByRole('button',{name:'Dirigir',exact:true}).click()
  await expect(canvas).toBeFocused()
  await page.keyboard.down('w')
  try{await expect.poll(async()=>Number(await page.getByLabel('Distância ao longo da ponte').textContent()),{timeout:45000}).toBeGreaterThan(10)}
  finally{await page.keyboard.up('w')}
  await mkdir('test-results/city',{recursive:true})
  await canvas.screenshot({path:'test-results/city/bridge-crossing.png'})
  await page.getByRole('button',{name:'Reiniciar travessia'}).click()
  await expect.poll(async()=>Number(await page.getByLabel('Distância ao longo da ponte').textContent())).toBeLessThan(6)
  expect(errors).toEqual([])
})
