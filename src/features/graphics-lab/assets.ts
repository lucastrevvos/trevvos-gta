import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export const LAB_AVATAR = {
  url: '/models/trevvos-citizen.glb',
  heightMeters: 1.75,
  license: '/models/LICENSE.txt'
} as const

export async function loadLabAvatar(signal: AbortSignal) {
  const response = await fetch(LAB_AVATAR.url, {
    signal,
    credentials: 'same-origin'
  })
  if (!response.ok) throw new Error('Personagem indisponível')
  return (await new GLTFLoader().parseAsync(await response.arrayBuffer(), ''))
    .scene
}
