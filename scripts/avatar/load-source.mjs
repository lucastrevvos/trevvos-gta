import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

// CPU inspection/gait authoring only. Textures stay unchanged in the shipped GLB.
// Remove their references in this in-memory copy so Node needs no browser decoder.
export async function loadSource() {
  const input = await readFile('public/models/human/casual-walker.glb')
  const jsonLength = input.readUInt32LE(12)
  const json = JSON.parse(input.subarray(20, 20 + jsonLength).toString('utf8'))
  const binStart = 20 + jsonLength + 8,
    bin = input.subarray(binStart)
  delete json.materials
  delete json.textures
  delete json.images
  for (const mesh of json.meshes)
    for (const primitive of mesh.primitives) delete primitive.material
  json.extensionsRequired = json.extensionsRequired.filter(
    (name) => name !== 'KHR_texture_basisu'
  )
  json.extensionsUsed = json.extensionsUsed.filter(
    (name) => name !== 'KHR_texture_basisu'
  )
  const text = Buffer.from(JSON.stringify(json)),
    padding = (4 - (text.length % 4)) % 4
  const chunk = Buffer.concat([text, Buffer.alloc(padding, 32)])
  const result = Buffer.alloc(12 + 8 + chunk.length + 8 + bin.length)
  result.writeUInt32LE(0x46546c67, 0)
  result.writeUInt32LE(2, 4)
  result.writeUInt32LE(result.length, 8)
  result.writeUInt32LE(chunk.length, 12)
  result.writeUInt32LE(0x4e4f534a, 16)
  chunk.copy(result, 20)
  result.writeUInt32LE(bin.length, 20 + chunk.length)
  result.writeUInt32LE(0x004e4942, 24 + chunk.length)
  bin.copy(result, 28 + chunk.length)
  // A fresh ArrayBuffer also works across Node/JSDOM realms in the real-asset tests.
  const array = new ArrayBuffer(result.length)
  new Uint8Array(array).set(result)
  const gltf = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(array, '')
  gltf.scene.animations = gltf.animations
  return gltf.scene
}
