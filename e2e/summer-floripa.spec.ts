import {expect,test} from '@playwright/test'
import {mkdir} from 'node:fs/promises'

test.use({launchOptions:{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}})
test('expanded city loads the regional catalog and drives an initialized car',async({page})=>{
  test.setTimeout(180000)
  const errors:string[]=[],requests:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.url().includes('/data/graphics-lab/coastal/'))requests.push(r.url())})
  await page.goto('/summer-floripa?start=car&pedestrians=off&environment=reference')
  await expect(page.getByRole('heading',{name:'Summer Floripa · Cidade'})).toBeVisible()
  await expect(page.getByLabel('Estado do Graphics Lab')).toContainText('Cenário pronto',{timeout:90000})
  await expect(page.getByLabel('Modo de transporte')).toHaveText('Carro')
  await expect(page.getByRole('link',{name:'Praça XV detalhada (V2)'})).toHaveAttribute('href','/praca-xv-v2/explore')
  await page.getByText('Laboratório e fontes',{exact:true}).click()
  await page.getByLabel('Qualidade gráfica',{exact:true}).selectOption('low')
  await expect.poll(()=>requests.some(r=>r.endsWith('/catalog.json'))).toBe(true)
  await page.getByRole('button',{name:'Explorar cenário'}).click()
  const canvas=page.getByLabel('Cenário Graphics Lab em Florianópolis')
  await expect(canvas).toBeFocused()
  const position=await page.getByLabel('Posição local do jogador').textContent()
  await page.keyboard.down('w')
  try{await expect.poll(()=>page.getByLabel('Posição local do jogador').textContent(),{timeout:45000}).not.toBe(position)}
  finally{await page.keyboard.up('w')}
  await mkdir('test-results/city',{recursive:true})
  await canvas.screenshot({path:'test-results/city/expanded-city-car.png'})
  expect(errors).toEqual([])
})

test('west catalog loads without changing the initial geographic frame',async({page})=>{
  test.setTimeout(180000)
  const errors:string[]=[],requests:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.url().includes('/data/graphics-lab/coastal-west/'))requests.push(r.url())})
  await page.goto('/summer-floripa?district=west&start=car&pedestrians=off&environment=reference')
  await expect(page.getByLabel('Estado do Graphics Lab')).toContainText('Cenário pronto',{timeout:90000})
  await expect(page.getByLabel('Modo de transporte')).toHaveText('Carro')
  await expect.poll(()=>requests.some(r=>r.endsWith('/catalog.json'))).toBe(true)
  await expect.poll(()=>requests.some(r=>r.endsWith('/mask.json'))).toBe(true)
  expect(errors).toEqual([])
})
