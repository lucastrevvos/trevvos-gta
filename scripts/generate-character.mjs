import { writeFile, mkdir, readFile } from 'node:fs/promises'
import { Box3, BoxGeometry, Group, IcosahedronGeometry, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'

// GLTFExporter usa FileReader também na exportação binária sem imagens.
globalThis.FileReader ??= class {
  result = null
  onloadend = null
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buffer) => { this.result = buffer; this.onloadend?.() })
  }
}

const palette = {
  jacket: '#438f85', trousers: '#29394e', boots: '#202733',
  skin: '#c9946c', hair: '#28252b', eyes: '#f4e9d4', pupils: '#14212b', trim: '#dbb865',
}
const batches = new Map()
let currentJoint = 'body'
const pivots = { body: [0, 0, 0], arm_left: [-0.245, 1.33, 0], arm_right: [0.245, 1.33, 0],
  leg_left: [-0.09, 0.79, 0], leg_right: [0.09, 0.79, 0] }

function part(name, geometry, position, rotation = 0) {
  const mesh = new Mesh(geometry)
  mesh.position.set(...position)
  mesh.rotation.z = rotation
  mesh.updateMatrix()
  const flat = geometry.index ? geometry.toNonIndexed() : geometry
  flat.applyMatrix4(mesh.matrix)
  flat.computeVertexNormals()
  const key = `${currentJoint}:${name}`
  if (!batches.has(key)) batches.set(key, [])
  batches.get(key).push(flat)
}
function box(name, size, position, rotation = 0) { part(name, new BoxGeometry(...size), position, rotation) }

// Mesmo humanoide original; pivôs reproduzíveis para animação procedural.
box('jacket', [0.37, 0.43, 0.25], [0, 1.16, 0])
box('trim', [0.018, 0.34, 0.012], [0, 1.16, 0.132])
box('trim', [0.09, 0.03, 0.015], [-0.105, 1.25, 0.135])
box('trousers', [0.31, 0.2, 0.22], [0, 0.85, 0])
for (const side of [-1, 1]) {
  currentJoint = side < 0 ? 'arm_left' : 'arm_right'
  box('jacket', [0.13, 0.32, 0.19], [side * 0.245, 1.17, 0], side * 0.09)
  box('jacket', [0.11, 0.23, 0.16], [side * 0.265, 0.92, 0.015])
  box('trim', [0.115, 0.035, 0.165], [side * 0.265, 0.817, 0.015])
  box('skin', [0.1, 0.115, 0.13], [side * 0.265, 0.745, 0.025])
  currentJoint = side < 0 ? 'leg_left' : 'leg_right'
  box('trousers', [0.135, 0.36, 0.18], [side * 0.09, 0.61, 0])
  box('trousers', [0.125, 0.32, 0.16], [side * 0.09, 0.29, 0])
  box('boots', [0.15, 0.14, 0.26], [side * 0.09, 0.07, 0.035])
  currentJoint = 'body'
  box('eyes', [0.047, 0.034, 0.025], [side * 0.056, 1.589, 0.126])
  box('pupils', [0.018, 0.024, 0.012], [side * 0.05, 1.588, 0.142])
  box('skin', [0.035, 0.065, 0.06], [side * 0.135, 1.56, 0])
}
box('skin', [0.11, 0.13, 0.11], [0, 1.405, 0])
part('skin', new IcosahedronGeometry(0.16, 1), [0, 1.57, 0])
box('skin', [0.04, 0.052, 0.045], [0, 1.55, 0.155])
box('hair', [0.245, 0.085, 0.24], [0, 1.7075, -0.012])
box('hair', [0.24, 0.12, 0.07], [0, 1.645, -0.12])

const model = new Group()
model.name = 'Trevvos Citizen'
model.userData = { author: 'Trevvos GTA contributors / Codex', license: 'MIT', heightMeters: 1.75, forward: '+Z', up: '+Y', original: true }
const joints = new Map(Object.entries(pivots).map(([name, position]) => {
  const joint = new Group()
  joint.name = name
  joint.position.set(...position)
  model.add(joint)
  return [name, joint]
}))
const materials = new Map(Object.entries(palette).map(([name, color]) => {
  const material = new MeshStandardMaterial({ color, roughness: 1, metalness: 0 })
  material.name = name
  return [name, material]
}))
for (const [key, geometries] of batches) {
  const [jointName, name] = key.split(':')
  const geometry = mergeGeometries(geometries)
  geometry.translate(...pivots[jointName].map((value) => -value))
  const mesh = new Mesh(geometry, materials.get(name))
  mesh.name = name
  joints.get(jointName).add(mesh)
}
const bounds = new Box3().setFromObject(model)
const scale = 1.75 / bounds.getSize(new Vector3()).y
const normalizer = new Matrix4().makeScale(scale, scale, scale)
normalizer.setPosition(0, -bounds.min.y * scale, 0)
model.applyMatrix4(normalizer)
const output = Buffer.from(await new GLTFExporter().parseAsync(model, { binary: true }))
const destination = new URL('../public/models/trevvos-citizen.glb', import.meta.url)
if (process.argv.includes('--check')) {
  if (!output.equals(await readFile(destination))) throw new Error('GLB difere do gerador; execute npm run asset:character')
} else {
  await mkdir(new URL('../public/models/', import.meta.url), { recursive: true })
  await writeFile(destination, output)
}
console.log(`Humanoide original articulado: ${output.length} bytes, ${materials.size} materiais, ${batches.size} meshes, 1.75 m`)
