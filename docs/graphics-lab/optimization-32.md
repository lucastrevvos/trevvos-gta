# Otimização antes da expansão — #32

Escopo: o mesmo recorte da Praça XV, sem streaming, expansão ou mudança artística
no personagem. O PR #31 foi integrado após CI e Playtest #009 (13/13, jogabilidade
7/10). A #30 está Done; a #29 continua Backlog. Dados, escala, âncoras geográficas,
marcos, câmera e regras físicas a 120 Hz são preservados.

## Baseline e comparação

O commit homologado é `ed788635800d446d780d7e93c9ea6c718dfa63a5`. Antes de editar
`src/`, foram criados um worktree separado e oito amostras com o mesmo harness,
incluindo quatro presets, três perfis/iluminação e caminhada fixa. O commit
`163b616` guarda esse baseline e os testes inicialmente vermelhos. Um trajeto de
colisão adicional foi medido depois no mesmo worktree imutável.

`scripts/benchmark-world.mjs` modifica apenas respostas HTTP do Vite, em memória,
para observar o renderer e contar candidatos. Não reescreve os arquivos da
aplicação. O replay usa 120 ticks de aquecimento e 180 medidos a 1/60 s (480 na
colisão), com render nativo por rAF. Pose, câmera, sol e distância percorrida são
comparáveis; não dependem de um `waitForTimeout` para definir deslocamento.

Há contadores de CPU/render e consulta assíncrona de GPU via
[EXT_disjoint_timer_query_webgl2](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/),
quando disponível. Queries pendentes são limitadas, descartadas em disjoint e
liberadas no context loss. Tempo de GPU inclui passes de sombras; CPU de submissão
e rAF são métricas separadas. A instrumentação tem overhead, aplicado em ambas
as versões. Não comparar seus tempos diretamente com o benchmark não instrumentado
da #30. Hardware, cache, amostras e limitações estão no [relatório](../playtests/issue-32.md).

## Índice estático e broad phase

`StaticSpatialIndex<T>` é uma grade métrica de **16 m** para AABBs estáticas.
Ela mantém índices por célula, deduplica uma entrada que ocupa várias células e
devolve os objetos na **ordem original**. Entradas duplicadas na lista original
continuam duplicadas: não se fundem entidades por nome/ID. Interseções de AABB
são inclusivas e funcionam em coordenadas negativas e fronteiras exatas.

Objetos que ocupam mais de 4.096 células vão para uma lista global pequena.
Consultas grandes ou coordenadas de célula fora de inteiros seguros fazem fallback
para filtro exaustivo de bounds, evitando loops enormes/overflow. Bounds inválidos
são rejeitados. O array/bounds de construção é copiado; a geometria continua
estática. Mudança de dados requer reconstruir o índice, não mutar footprints em uso.

Colisores são indexados por seus bounds completos (círculo com raio; todos os
anéis do polígono). Cada iteração de `moveWithCollisions` consulta o AABB do
segmento **restante**, expandido por 0,32 m + epsilon de 1 µm. Depois de um contato,
a projeção pode sair da caixa inicial: o índice é consultado novamente. O narrow
phase, a ordem de empate, os sweeps contínuos, margens e limites não mudam.
O provider exaustivo continua disponível na comparação.

Pavimentos lineares são indexados pelo segmento com sua meia largura, incluindo
as extremidades circulares usadas pela função anterior. Áreas usam os bounds do
anel externo. A consulta pontual ainda executa o mesmo teste de segmento/anéis e
máximo de offset; o DEM bilinear e seu gradiente não são aproximados pelo índice.

TDD inicial: cinco testes falharam com o stub que devolvia tudo e com o solver
array-only. Depois passaram fronteiras, duplicatas, consultas enormes, configuração,
1.000 consultas aleatórias e recálculo do volume após slide. Foram acrescentados
200 sweeps longos com equivalência exata de normais/contatos, proteção de overflow,
grade de consultas no snapshot real e estados completos iguais em 10/60/144 Hz.
O teste de redução de candidatos mede trabalho, não FPS.

## Partições visuais, LOD e sombras

Os pisos preservam **cada triângulo, normal e UV**. São distribuídos em células
pelo centro do triângulo, com bounds calculados dos vértices reais. Um triângulo
pode ultrapassar a célula; o culling continua conservador, sem recortes/fendas.
Instâncias de janelas, troncos e folhagem usam células locais, matrizes e cores
originais. Geometrias base e texturas são compartilhadas entre células.
As células visuais finais são de **64 m**, independentes das células físicas de
16 m. A calibração de 48→64 m na praça reduziu 376→342 calls, 294.991→292.259
triângulos e 188→135 grupos LOD; variações pequenas de CPU/GPU não foram tratadas
como ganho garantido. Aumentar a célula indefinidamente voltaria a perder culling.

O [culling do InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html)
usa agora esferas por grupo local, em vez de uma esfera que cobre toda a cidade.
É o frustum do Three.js que decide cada passe. Não se aplica `visible=false`
apenas porque um caster está fora da câmera principal: isso apagaria sombras.
Os perfis e mapas de sombra 1024/2048 são mantidos. O particionamento também
reduz vértices submetidos ao passe de sombra, sem encurtar arbitrariamente seu alcance.

| Grupo | Nível próximo | Nível distante | Proteção |
| --- | --- | --- | --- |
| Janelas comuns | Caixas originais, 12 triângulos por peça | Planos, 2 triângulos | Nenhuma troca a menos de 70 m do grupo |
| Folhagem comum | Icosaedro original, 80 triângulos | Icosaedro, 20 triângulos | Nenhuma troca a menos de 90 m |
| Ornamentos de fachadas comuns | Geometria original | Fade do detalhe subpixel, mantendo paredes/telhados/janelas | Limite mínimo 100 m |
| Catedral, Palácio e Figueira | Modelos completos | Mantidos completos | Folhagem da Figueira separada/protegida |

O tamanho aparente usa raio representativo da **peça**, altura do viewport, FOV,
zoom e distância à caixa mais próxima do grupo. A caixa conservadora mantém
peças próximas em alta qualidade mesmo quando o centro da célula está longe.
Referências: raio 1 m/12 px para janelas, 2,5 m/28 px para copas e 0,35 m/8 px
para ornamentos. Leve multiplica o limiar por 1,25, alto por 0,75.

A decisão usa banda de histerese ±15% de pixels e margem de retorno de 10% na
distância mínima. O fade exponencial tem constante de 120 ms. Máscaras complementares
ancoradas no mundo fazem a transição entre níveis, inclusive no depth material;
não há ruído temporal nem troca binária imediata no limiar. Isso é uma dissolução
espacial, não um morph perfeito; pode haver granulação fina durante a transição.
Não se aplica a personagens ou à arquitetura dos três marcos.

Materiais de fade são próprios por grupo para manter uniforms corretos. Quando o
nível estabiliza, a peça volta a usar o material original **compartilhado** e o
depth material normal; os materiais extras são usados só nas transições. O cálculo
de LOD para quando câmera/perfil/FOV/viewport e níveis estão estáveis. Nenhum
colisor, altura do piso ou raycast de câmera depende do LOD visual.

O modo **Referência** usa batches originais, detalhes completos e consultas
exaustivas. A troca reinicia a exploração no preset; o harness reaplica perfil e
iluminação antes de comparar. Ela preserva view/avatar no URL. Não é streaming
nem troca de geografia em runtime.

## Recursos e limitações

Geometrias base de instâncias e mapas são reutilizados. Arrays de matrizes dos
dois níveis e partições geram custo adicional de memória/objetos e mais draw calls.
Isso é explicitado no relatório, inclusive CPU de submissão, carga e heap.
Não foi adotada uma nova dependência, atlas, compressão de assets, WebGPU obrigatório
ou simplificação automática de footprints.

Todos os níveis, inclusive invisíveis, permanecem na árvore para descarte. Materiais
de transição/depth também pertencem ao mundo e entram na coleta deduplicada da
sessão. Substituir um visual remove seu registro LOD e libera seus materiais
privados, preservando mapas compartilhados. O cleanup de renderer, abort, input,
RAF, observer e Skeleton é o anterior. Testes de descarte não provam ausência
universal de vazamento ou consumo de VRAM; heap é aproximado.

## Proposta para a próxima etapa: regiões

Proposta, **não implementada**:

1. Regiões de aproximadamente 256×256 m em uma grade métrica, com origem WGS84 e
   versão de dados explícitas. A conversão atual continua igual nesta entrega;
   para a cidade inteira, validar uma projeção/local frame apropriado antes de
   prometer precisão de longa distância.
2. Cada entidade mantém ID/origem/coordenadas globais. Um prédio que cruza a borda
   tem um proprietário e referências nos vizinhos, sem cortar footprint/modelo
   ou desenhar duplicado. Superfícies lineares usam segmentos canônicos, alturas
   e vértices de borda compartilhados para evitar degraus entre regiões.
3. Dentro da região, manter células visuais menores e índices físicos próprios.
   A consulta física visita todas as regiões do volume varrido, inclusive halo e
   slides sucessivos. A carga física se confirma entre ticks; não remover dados
   sob o jogador ou substituir silenciosamente terreno desconhecido por plano.
4. Anel próximo de física/colisores sempre residente; anel visual escolhido por
   frustum, tamanho aparente e alcance dos casters de sombra. Prefetch depende de
   velocidade máxima e orçamento, não apenas da posição do centro da câmera.
   Limites temporários continuam identificados se faltar uma região segura.
5. Catálogo de assets com referências por região: buffers de instância são locais,
   modelos/mapas compartilhados só são liberados no último usuário. Cancelar carga
   tardia sem ressuscitar região descarregada; manter fallback do personagem.
6. Orçamento deve ser validado pelo custo **incremental** de uma região: CPU de
   submissão, física/candidatos, GPU, heap, payload e tempo de carga. Os ganhos
   atuais de triângulos/GPU não autorizam multiplicar draw calls sem limite.
   Aumentar densidade/regiões só após medir a CPU mais fraca e dispositivos reais.
7. Rebase de origem para manter buffers float32 locais e coordenadas geográficas
   double, com câmera e física atualizadas juntas, quando a expansão demonstrar
   necessidade. Nada disso foi antecipado no recorte atual.

Fontes, licenças e assets permanecem os mesmos: OSM/ODbL, DEM e seus créditos,
arquitetura/texturas originais MIT, tevy CC0 e corrida original MIT. Nenhum mapa
novo, modelo facial, clipe de caminhada ou serviço foi incorporado.
