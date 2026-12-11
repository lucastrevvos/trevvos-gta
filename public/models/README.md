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
Materiais PBR com cores sólidas e normais facetadas; sem texturas, animações,
rig, extensões comprimidas ou dependências remotas. Malhas agrupadas por material
reduzem draw calls: oito malhas, oito materiais e 416 triângulos, em 47.560 bytes.
Personagem é estático; rig e movimentação são outro escopo.
