# Trevvos Citizen

Humanoide low-poly original criado proceduralmente por Codex para o projeto
Trevvos GTA, sob direção do mantenedor Lucas. Não deriva de modelo de terceiros,
de pessoa real nem de assets de GTA. Licença MIT, em `LICENSE.txt`, limitada ao
modelo e ao seu gerador. Three.js é uma dependência MIT independente.

Arquivo local: `trevvos-citizen.glb` (glTF 2.0 binário). Reprodução:
`npm run asset:character`; verificação: `npm run asset:character:check`.
O gerador está em `scripts/generate-character.mjs`, com primitivas geométricas e
cores próprias. Não requer Blender, serviço, API ou arquivo externo.

Unidades em metros, altura 1,75 m, pés em Y=0, +Y para cima e +Z para a frente.
Materiais PBR com cores sólidas e normais facetadas; sem texturas, clips de animação,
skin/skeleton, extensões comprimidas ou dependências remotas. A adaptação reproduzível
da issue #5 preserva geometria/aparência e agrupa malhas por material e membro:
17 malhas, oito materiais compartilhados e 416 triângulos, em 54.808 bytes.
Pivôs `arm_left`, `arm_right`, `leg_left`, `leg_right` ficam nos ombros/quadris;
`characterAnimation.ts` oscila os membros conforme a distância percorrida e retorna
à pose estática em idle. Não usa animação ou modelo de terceiros.
