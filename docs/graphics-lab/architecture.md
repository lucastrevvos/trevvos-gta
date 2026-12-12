# Graphics Lab — decisões de arquitetura

Registro da arquitetura na #23. Atualização: o PO aprovou Three.js como direção
principal no Playtest #006; a #25 refina a aparência sem remover MapLibre ou
expandir a região. Ver [decisões do refinamento](refinement-25.md).

Status histórico da #23: experimento, não aprovação de migração definitiva. O produto passa
a ser um jogo geográfico; o antigo gerenciador de afazeres foi abandonado. A #7
antiga e o restante do backlog não foram alterados nesta entrega.

## Duas experiências preservadas

`/` continua a prova de conceito MapLibre homologada nas issues #1–#6.
`/graphics-lab` monta um mundo Three.js, com câmera de perspectiva, renderer e
contexto WebGL próprios. A composição React usa imports dinâmicos: o Lab não
instancia MapLibre nem consulta tiles em runtime. Links explícitos permitem
comparar as experiências; não há conversão destrutiva do protótipo.

| Responsabilidade | Implementação e limite |
| --- | --- |
| Geographic Data | `geography.ts` valida/carrega dois JSON locais; IDs, versões, tags selecionadas, rings/holes e origem permanecem no DTO. Importador Python separado, atualização explícita. |
| Coordinate System | `coordinates.ts`: referencial tangente aproximado WGS84, X leste/Y cima/−Z norte, em metros; latitude/longitude/altitude ↔ XYZ com testes. |
| World Generation | `world.ts` converte feições reais, conforma piso/vias ao DEM e produz volumes, fachadas, telhados e vegetação. Não cria uma malha fictícia de ruas ou prédios. |
| Rendering | `session.ts`: Scene, PerspectiveCamera, WebGLRenderer, Sky, sol/hemisfério, sombras, perfis, resize e métricas. |
| Asset Management | `assets.ts` carrega o GLB local com abort; `shared/avatarAsset.ts` normaliza/libera recursos; `materials.ts` gera texturas originais. |
| Physics | `physics.ts`: círculo horizontal do avatar contra footprints/holes, troncos, monumentos e mobiliário. Broad phase por bounds para edifícios e subpassos ≤12 cm. |
| Player Controller | `input.ts` captura apenas o canvas; `player.ts` atualiza estado por delta, normaliza diagonais, aplica walk/run, limites e superfície. |
| Animation System | `shared/avatarAnimation.ts` reutiliza o humanoide original: idle estático, walk e run procedurais ligados à distância percorrida. |
| Camera System | `camera.ts`: órbita por yaw/pitch/distância, amortecimento temporal, raycast contra geometrias opacas e proteção contra solo. |
| Game Loop | `gameLoop.ts`: delta limitado, publicação de snapshots a 4 Hz, métricas de janela e pausa em blur/aba oculta; cleanup/falha não rearmam loop. |
| HUD | `LabHud.tsx`: minimapa SVG de vias/pontos do snapshot, orientação, ritmo, proximidade e feedback de colisão/limite. Nenhum segundo renderer. |

Só normalização/descarte e animação do avatar foram extraídos para `shared`, pois
há reuso concreto entre os dois renderizadores. O Lab não importa internos da
feature MapLibre. O HUD anterior dependia de tiles/estado MapLibre: reutilizamos
linguagem visual e semântica, não essa dependência. Não há sistema de missões no Lab.

## Geografia e ancoragem de assets

A origem do recorte fica em −48.54975, −27.59750. Escalas horizontais usam raios
de curvatura WGS84 na latitude de origem; o referencial plano é uma aproximação
adequada para centenas de metros, não projeção única para a cidade inteira.
Y conserva a referência vertical do DEM. Não há GPS, conversão geoidal certificada
ou promessa de acurácia cadastral. Para expansão, cada região precisa de origem
local/floating origin e dados curados; conservar latitude/longitude é essencial.

Footprints não são aproximados por caixas. Extrusões usam rings/holes reais e
âncoras locais por entidade. Altura OSM é preservada quando disponível; níveis
informados têm preferência para pavimentos, e alturas ausentes são estimadas.
Fachadas, janelas, telhados e dimensões de vegetação/mobiliário são arte procedural
identificada como tal. [Fontes e fidelidade](sources.md).

`world.entityRoots` associa ID OSM a Group com posição e metadados geográficos.
`replaceBuildingVisual(id, Object3D)` substitui seus filhos e oculta as janelas
procedurais correspondentes, preservando a âncora e o footprint de colisão.
Um futuro GLB deve vir em metros, Y para cima, alinhado ao referencial local do
prédio; dimensões/orientação ainda exigem curadoria. A troca de visual não refaz
automaticamente a física detalhada. Árvores/janelas instanciadas podem ser
regeneradas a partir do mesmo DTO; não há hot streaming ou gestor universal de assets.

## Movimento e física

Caminhada 1,5 m/s; corrida 4,5 m/s com Shift. WASD/setas são relativos ao yaw da
câmera; diagonais são normalizadas. Delta máximo 50 ms descarta atraso excessivo
após suspensão/baixo FPS. Raio horizontal 32 cm; subpassos e resolução por eixos
impedem atravessar obstáculos estáticos e permitem deslizar ao longo deles.
Altura acompanha o DEM mais a superfície de pavimentação/calçada e offset de 3 cm.

Avaliado [Rapier Character Controller](https://rapier.rs/docs/user_guides/javascript/character_controller/):
oferece shape casts, slopes/autostep e interação com corpos móveis. Nesta fatia
sem saltos, gravidade ou dinâmica, o controlador cinemático resolve a validação
com menos integração e sem dependência/WASM adicional. Rapier deve ser reavaliado
quando houver necessidade demonstrada de corpos dinâmicos, degraus/declives mais
fiéis ou veículos; não implementamos essas capacidades agora.

Limitações: colisão por footprint é conservadora, sem portas/interiores, colisão
com copas ou anatomia completa. Superfícies de calçada são aproximadas; não há
IK/foot locking. A câmera contrai para evitar obstáculos, podendo mudar distância
rapidamente perto de paredes; não é solução completa para todas as oclusões.
O limite retangular é um recorte de teste, sinalizado em cenário/minimapa/HUD,
não uma barreira física ou regra final de gameplay.

## Qualidade e desempenho

Materiais MeshStandardMaterial, texturas próprias de cor/bump, roughness e
metalness; mipmaps/filtragem linear reduzem cintilação. Vidro é opaco estilizado,
sem transmissão/reflexões de alta fidelidade. Sky/iluminação são de estudo,
independentes de horário/clima real. A aparência é uma base semi-realista
experimental, não reconstrução fotográfica de Florianópolis.

Vias/pavimentos são agrupados por material. Janelas e vegetação usam instancing;
edificações mantêm culling por objeto. Há três perfis: leve (DPR≤1, sem sombras),
equilibrado (DPR≤1,5, sombras 1024) e alto (DPR≤2, sombras 2048). Desligar luz solar
permite comparar iluminação ambiente. Shadow maps são liberados no perfil leve.
Não adicionamos LOD, Draco/KTX ou pós-processamento sem necessidade medida; o
recorte cumpriu a meta inicial na GPU testada, mas software rendering foi lento.
Expansão exigirá batches por região, culling/LOD mais finos e orçamento de assets.

O relatório registra FPS/frame time/p95 de rAF, draw calls e triângulos por
`renderer.info` incluindo passes de sombra, carga inicial, dimensões, heap JS
quando exposto e string do backend gráfico. CPU em `render()` não é tempo de GPU;
contagem de texturas/geometrias não mede bytes de VRAM. Não extrapolar 60 FPS a
outros hardwares ou resoluções. [Resultados e evidências](../playtests/issue-23.md).

## WebGPU

Investigado o [WebGPURenderer oficial](https://threejs.org/manual/pages/webgpurenderer):
há inicialização assíncrona, materiais/nós TSL e fallback WebGL2, mas a documentação
mantém ressalvas de compatibilidade/desempenho. A entrega usa o WebGLRenderer já
presente e validado. Geographic Data, física, controle e HUD são independentes do
backend; a troca ficaria na sessão de rendering e nos materiais. Sky/shaders e
qualquer pós-processamento precisariam de equivalentes compatíveis e novo benchmark.
Não há promessa de aceleração automática nem dependência obrigatória de WebGPU.

## Ciclo de vida, falhas e evolução

Uma sessão possui fetches/abort, cena, modelo, renderer, RAF, input, ResizeObserver
e listeners. Desmontagem invalida respostas tardias e libera materiais/texturas,
geometrias, instâncias, linhas e renderer. `forceContextLoss` é usado somente no
contexto próprio do Lab; nunca no contexto compartilhado do MapLibre. Falhas de
dados/modelo/contexto encerram entrada/loop e oferecem retry sem duplicar canvas.

Dados geográficos versionados e regionais permitem futuramente carregamento por
bbox e curadoria de outras cidades. O estado local do jogador não é contrato de
rede; multiplayer/veículos exigirão decisões de física, autoridade e precisão.
Essas possibilidades não foram implementadas como engine antecipada.
