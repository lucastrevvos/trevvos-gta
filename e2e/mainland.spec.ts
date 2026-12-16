import {expect,test} from '@playwright/test'
import {mkdir} from 'node:fs/promises'

test.use({launchOptions:{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}})
test('audited mainland catalog opens in the continuous city session',async({page})=>{
  test.setTimeout(180000)
  const errors:string[]=[],requests:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.url().includes('/data/graphics-lab/coastal-mainland/'))requests.push(r.url())})
  await page.goto('/summer-floripa?district=mainland&start=car&pedestrians=off&environment=reference')
  await expect(page.getByLabel('Estado do Graphics Lab')).toContainText('Cenário pronto',{timeout:90000})
  await expect(page.getByLabel('Modo de transporte')).toHaveText('Carro')
  await expect.poll(()=>requests.some(r=>r.endsWith('/catalog.json'))).toBe(true)
  await expect.poll(()=>requests.some(r=>r.endsWith('/mask.json'))).toBe(true)
  await page.getByRole('button',{name:'Explorar cenário'}).click()
  const canvas=page.getByLabel('Cenário Graphics Lab em Florianópolis')
  await expect(canvas).toBeFocused()
  const position=await page.getByLabel('Posição local do jogador').textContent()
  await page.keyboard.down('w')
  try{await expect.poll(()=>page.getByLabel('Posição local do jogador').textContent(),{timeout:45000}).not.toBe(position)}
  finally{await page.keyboard.up('w')}
  await mkdir('test-results/city',{recursive:true})
  await canvas.screenshot({path:'test-results/city/continuous-mainland.png'})
  expect(errors).toEqual([])
})
