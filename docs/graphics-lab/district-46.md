# L4.0 — preparação do distrito central (#46)

**Entrega técnica, sem expansão ativada.** O cenário homologado continua em
`/graphics-lab`. A projeção serve ao corredor proposto; a representação física
costeira ainda não serve. O plano marca `runtimeEnabled: false` e dois gates
reprovados: máscara de terra/água e suporte explícito de catálogo irregular.
Não há alteração de jogador, bicicleta, NPCs, sons, terreno ou renderer.

O PR #44 foi integrado por squash após CI aprovada, com aceite do PO **8/15,
imersão 5/10**, passos aprovados e ressalvas dos NPCs preservadas na #45.
Base reproduzível: `273dee9235f8639153fd04d0dbea699acce118e0`.

## Extensão real proposta

![Plano geográfico real, sem expansão ativada](district-46/map.svg)

[Plano/manifesto gerado](district-46/plan.json),
[fonte OSM sanitizada](../../scripts/geography/district-source.json) e
[avisos de licença](../../scripts/geography/district-LICENSE.txt).

- Origem preservada: **-48.54975, -27.59750**, altitude de referência **13,496 m**.
  +X leste, +Y acima do datum DEM existente, −Z norte. Sem transformação vertical certificada.
- Destino: passeio da orla norte próximo à Praça Esteves Júnior,
  **-48.5535985, -27.5865938**, nó OSM `8461367292`, `way/911251304`.
  É a margem da Beira-Mar Norte, distinta da orla próxima do Mercado, ao sul/oeste
  do laboratório. A [PMF identifica a Avenida Rubens de Arruda Ramos como
  Beira-Mar Norte](https://redeplanejamento.pmf.sc.gov.br/pt-BR/projetos/marina-beira-mar).
- Menor caminho **no grafo considerado e para esse destino**: **1.610,002 m**,
  Praça XV → Arcipreste Paiva → Vidal Ramos → Osmar Cunha → caminhos públicos/
  Othon Gama d'Eça → travessias e passeio costeiro. Dijkstra usa nós/arestas OSM
  reais; sem snap entre nós próximos, atalhos por prédios ou segmentos pela água.
  Não é afirmação de menor caminho global de toda a cidade.
- Alternativa interior via Esteves Júnior: **1.356,315 m**, termina antes da margem.
  A distância direta final de cerca de 48 m **não foi adicionada como travessia**.
  Ruas comuns usam eixos reais com circulação de calçada **estimada**; largura livre,
  acessibilidade e clearance não foram levantados. `foot=no`, `use_sidepath`,
  acesso privado e vias expressas são excluídos. O passeio final proíbe bicicleta;
  a ciclovia adjacente proíbe pedestres. Não homologamos rota ciclável nova.
- Bbox da rota: **[-48.5535985,-27.5973682,-48.5494497,-27.5860011]**.
  Aquisição limitada: **[-48.569,-27.6015,-48.5474,-27.581]**; contém referências
  futuras, sem transformar esse retângulo inteiro em área jogável.
- Células de 256 m, corredor conservador com margem de planejamento de 80 m:
  **10 novas**, **22 no catálogo combinado**. A margem é hipótese para contexto
  urbano/halos, sujeita à validação de suporte; não é medição de largura de rua.
  Lista exata/ownership/halos no manifesto. Há **6 células ausentes dentro do
  envelope**. Preencher o retângulo inteiro ampliaria a área e incluiria água.
- Ponte Hercílio Luz: apenas controle geográfico no extremo oeste do eixo OSM
  `way/687688904`, **-48.5699129,-27.5945985**. Beira-Mar mais ao norte: apenas
  controle em `way/1580187256`. Sem modelo de ponte, detalhamento ou novos bairros.

## Precisão, costa e bloqueio verificável

Tolerância: **≤1 m de erro da aproximação horizontal e de distância**, adequada
à simulação métrica local. Não constitui precisão cadastral dos dados originais.
Comparações independentes: ECEF/ENU WGS84 e geodésica inversa Vincenty (controle
equatorial conhecido), além de ida/volta e orientação no runtime TypeScript.

Nos cantos/centros de todas as 22 células **incluindo halos DEM de 128 m**:
erro máximo ENU **0,100 m**, distância à origem **0,020 m**, distâncias entre
pontos auditados **0,129 m**. Não é prova analítica de todos os pontos possíveis.
O controle da ponte tem erro ENU **0,171 m**, mas X **−1.990,581 m**, fora da guarda
runtime de 1.500 m. Nenhum limite foi aumentado; expansão futura exigirá envelope
explicitamente revalidado e testes de compatibilidade. Não há necessidade demonstrada
de floating origin para este corredor.

O novo extrato preserva **27 linhas costeiras direcionadas e 3 relações de água**
com membros disponíveis. Coordenadas, IDs/versões e papéis de anéis permanecem
na fonte; não inferimos uma face fechada de oceano. Pela
[convenção OSM](https://wiki.openstreetmap.org/wiki/Tag:natural%3Dcoastline), terra
fica à esquerda e água à direita da linha dirigida. O contrato conserva cadeias
abertas e ilhas/buracos para a L4.1; `landMaskReady` permanece falso.

**Bloqueios para ativar:**

1. `world.ts` ainda cria um plano retangular de terreno por célula. As células
   novas `-1:-5`, `-2:-5` e `0:-5` intersectam costa real. Ativá-las assim
   apresentaria água como solo genérico e potencialmente caminhável.
2. `unavailableColliders()` protege entradas do catálogo ainda não prontas;
   não gera guardas para células ausentes de um catálogo irregular. `worldAt()`
   pode usar a superfície da região ativa mais próxima. Isso não oferece suporte
   seguro nas seis lacunas do plano proposto.

Mitigação mínima antes da ativação: construir/validar máscara costeira com anéis
e buracos completos; recortar terreno e bloquear água; tratar lacunas/contorno
do catálogo nos sweeps e contato; validar rotas de cada modalidade, ownership
de fronteira e suporte com falhas/retry. O preflight lista donos canônicos fora
do corredor para curadoria, sem mover footprints ou duplicar desenhos.
Depois gerar payloads regionais e medir construção/compilação/upload incremental.
Não adicionamos shader/água visual nem fizemos refatoração para contornar esses gates.

## Dados, pipeline e direitos

Aquisição explícita em 13/12/2026 UTC pela
[API OSM de bbox](https://api.openstreetmap.org/api/0.6/map?bbox=-48.569,-27.6015,-48.5474,-27.581),
com User-Agent Trevvos. XML bruto fora do repositório; resposta **6.042.424 bytes**,
SHA no source. O arquivo sanitizado retém geometrias e tags necessárias,
sem metadados de contribuidores. A base derivada permanece **ODbL-1.0**,
© OpenStreetMap contributors, editável neste repositório, com atribuição e
share-alike na redistribuição, inclusive comercial.
[Termos primários](https://www.openstreetmap.org/copyright/en).

DEM: mesmo PNG Terrarium **12/1495/2374**, **44.886 bytes**, SHA
`ed0eaf3d219a8301e79a6401a69b89f6b29ac174ef89099ca79792fbf5fb9ca8`,
agora pinado localmente para preflight offline. Mapzen/Tilezen, SRTM/GMTED2010
USGS e ETOPO1 NOAA, com [registro de direitos/atribuição](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
Não há linhagem por pixel. O preflight verifica cobertura sem extrapolar,
gera hashes das grades canônicas de 4 m/halos de 128 m e preserva exatamente as
alturas antigas. As novas grades **não são payloads runtime**. A reamostragem
não melhora a precisão nativa nem classifica terra/água. Não alteramos relevo.

O runner Ubuntu/Python 3.14.4 revelou uma divergência no hash de uma grade ao
reamostrar durante `--check`. A correção segue o pipeline do Centro: aquisição
explícita prepara e pina **61.760 novas amostras** em `district-dem.json`
(1.336.131 bytes), com hashes do PNG e da base canônica anterior. Reprodução lê
essas amostras e falha se a cobertura/fonte mudar; não reamostra silenciosamente.
Todos os hashes locais das grades anteriores foram preservados. Windows e
Linux/Python 3.12/3.14 foram comparados; a CI verifica a fonte pinada no runner.

`prepare_district.py` reproduz plano/mapa a partir da fonte sanitizada e PNG,
sem rede. Source/resposta/DEM/catálogo têm hashes; caminhos, supercover das
células, ownership e gates são determinísticos. Feições existentes do Centro
prevalecem por ID na análise, preservando footprints e marcos homologados.
Nada novo é importado pela aplicação ou copiado para `public/`.
Relações de edifícios e seus membros também ficam preservados para montagem
de anéis/holes no empacotamento futuro; o preflight não os apresenta como novos
payloads renderizáveis nem preenche relações incompletas por aproximação.
GeoPortal/MDT municipal continuam fora do pacote: não foi estabelecida licença
de redistribuição por camada, conforme [investigação existente](sources.md).
OpenFreeMap permanece só na prova MapLibre; não baixamos seus tiles para o Lab.

## Medições e decisão de desempenho

Hardware: Windows, AMD Ryzen 7 5700U, AMD Radeon integrada; Chromium
**160.0.8195.19**, ANGLE D3D11, **1280×800/DPR1**, perfil equilibrado.
Replay fixo de 60 Hz, física existente a 120 Hz, 120 ticks de warm-up e 480
medidos (30 extras para montar bicicleta). Streaming, NPCs e áudio ligados;
relógio pausado, dia/limpo às 14h e bicicleta/chuva às 18h. Nenhuma captura/teste
pesado simultâneo. CPU de submissão não é GPU; heap não é VRAM.

| Cenário | Intervalo RAF média/p95/p99/máx ms | CPU render média/p95 ms | GPU válida média/p95 ms | Carga ms | Heap MB | Calls / triângulos |
|---|---|---|---|---|---|---|
| Base: colisão Figueira | 18,15 / 34,10 / 64,30 / 175,50 | **7,28** / 11,00 | 9,15 / 18,22 | 3272 | 123 | 488 / 502314 |
| Preparação: colisão Figueira | 17,27 / 27,90 / 39,60 / 89,00 | 5,42 / 7,90 | 8,19 / 18,04 | 3112 | 139 | 478 / 501738 |
| Base: bicicleta/chuva | 16,94 / 27,00 / 36,20 / 96,40 | 4,63 / 6,70 | 5,11 / 10,67 | 3008 | 103 | 420 / 332506 |
| Preparação: bicicleta/chuva | 17,23 / 27,10 / 39,50 / 122,10 | 4,40 / 6,30 | 6,34 / 14,58 | 3500 | 131 | 420 / 332506 |

O runtime final é o homologado: **não atribuímos essas diferenças a otimização**.
NPCs ativos na colisão variaram 11→12 (alvo 16); bicicleta/chuva manteve 3,
mesmas posições, câmera, calls/triângulos e recursos. GPU tem 480–482 amostras
assíncronas válidas e zero disjoint. FPS HUD final 59,5 não representa toda a
amostra. Queries em voo na fronteira do warm-up podem acrescentar 1–2 amostras;
não há correspondência um a um com os ticks de simulação. O intervalo médio
implica aproximadamente 55–59 FPS e tem picos.
A base de colisão excede a meta CPU render média de **6 ms**; GPU permaneceu
dentro de **12/24 ms** média/p95. A chuva piorou GPU nesta repetição, embora
sem mudança gráfica; não escondemos variabilidade nem prometemos 60 FPS.
CPU física no HUD (janela móvel de 120 amostras): média **0,082–0,118 ms**,
p95 **0,200 ms**; residência máxima **6**,
recursos regionais estimados máximos **42.233.416 bytes**, sem aumentar orçamento.
Long tasks na medição: máximos **172/78 ms** (colisão base/preparação) e
**85/121 ms** (chuva); preparação inicial teve picos **1.332–1.752 ms**.

Diagnóstico separado por CPU sampling CDP: primeira utilização de shader
`WebGLProgram.onFirstUse` acumula **1.446,6 ms** de self time amostrado na carga;
`getContext` **517,4 ms**, criação de texturas **100,2 ms**, `buildWorld` **39,4 ms**.
`getProgramInfoLog`/checagens de link no primeiro uso podem sincronizar com o
driver. É evidência de compilação/primeiro uso, não tempo GPU exato nem uma
causalidade universal para cada pico. Desativar checagem de shader esconderia
diagnóstico e não foi adotado. Construção regional já cede por blocos; antes de
ativar a costa, avaliar `compileAsync` por fila/lease e uploads graduais sem
ativar física antes do recurso pronto. O sampler não integra a comparação FPS.

Seleção de catálogo, 25 lotes medidos após 5 de aquecimento, 128 posições/lote:
**12 células 0,00125 ms; 22 células 0,00270 ms; 64 células 0,00588 ms** por
consulta, médias. Sonda hipotética de 4096: **0,297 ms**, fora do limite runtime.
Cache avaliado: **0,00375 ms** em 22 células, pior; descartado. Sem índice novo
ou mudanças no hot path. Testes de escala com 4096 metadados comparam ordem,
dependências, residência e descarte reais contra a seleção exaustiva.
Os limites continuam **6 leases/64 MiB, 2 fetches/1 construção**, catálogo ≤64.

Regressão de exploração no recorte atual: **duas idas/voltas contínuas**
Praça XV–Mercado, teclado/mouse, uma navegação de página, zero erros JS,
**20 descarregamentos**, pico de 6 regiões. Recursos regionais ao retornar:
**40,9 → 40,9 MiB** nas duas voltas (estimador do HUD); não é prova de ausência
universal de vazamentos. [Registro](../playtests/issue-46/streaming-cycles.json).

JSONs completos, hashes, perfil CPU e capturas antes/depois estão em
[evidências](../playtests/issue-46/). Os assets runtime e tamanho do mapa servido
permanecem iguais; os inputs novos são apenas ferramentas offline/documentação.
Memória de novos payloads costeiros/GPU futura não foi medida, pois não existem.

## Verificação e homologação

TDD: contratos escritos antes do script, falhando por ausência de implementação;
depois testes de grafo sem snap/acesso privado/use_sidepath, cadeias costeiras
abertas, supercover inclusivo, geodésia, gates, source/ownership, DEM/halos e
extrapolação. TypeScript testa coordenadas reais e seleção com descarte de leases.
`npm run check` aprovado: lint sem warnings, typecheck, **193 testes Vitest em
36 arquivos**, **9 testes geográficos Python**, integridade/reprodução dos dois
GLBs, regiões, novo preflight, nove sons originais e build. Dependências/lockfile
inalterados; permanece o aviso de chunks grandes já existente no build.

**10/10 Playwright aprovados (15,5 min)**: percurso a pé com duas voltas, falha/retry regional,
envelope da bicicleta, bicicleta estática/fallback, controles ambientais,
pedestres, áudio/foco/mute, câmera/geografia, recuperação de dados/GLB e MapLibre.
Omitidos os demais cenários de polimento visual, animações/perfis/atmosfera
exaustivos e percurso completo de bicicleta, pois seus contratos e runtime não
mudaram; a seleção cobre suporte/streaming e preservação das integrações.
[Seleção e resultados reproduzíveis](../playtests/issue-46/verification.json).

```powershell
npm ci
npm run check
npm run dev -- --port 5173 --strictPort
# http://127.0.0.1:5173/graphics-lab — cenário anterior preservado
npm run test:geography
npm run asset:district:check
python scripts/geography/prepare_district.py # regenera plano/mapa offline
node scripts/benchmark-catalog.mjs
```

Para repetir o benchmark visual, configure `PLAYWRIGHT_BROWSERS_PATH` conforme
a instalação local, `TREVVOS_BENCH_OUTPUT=docs/playtests/issue-46`,
`TREVVOS_BENCH_ONLY=collision`, `TREVVOS_BENCH_STREAMING=on`,
`TREVVOS_BENCH_NPCS=on`, `TREVVOS_BENCH_ENV=simulated`, `TREVVOS_BENCH_AUDIO=on`
e rode `node scripts/benchmark-world.mjs http://127.0.0.1:5173 repeticao on`.
Para chuva: `ONLY=locomotion`, `HOUR=18`, `WEATHER=rain`, `BICYCLE=1`, `FRAMES=480`
(todos com prefixo `TREVVOS_BENCH_`). Não executar junto de testes/capturas.

Não há vídeo de percurso até a nova orla: corredor não ativado, conforme opção
de entrega técnica da issue. Não apresentamos uma navegação por mapa ou teleporte
como gameplay. #29/#36/#45 permanecem em Backlog; esta entrega não as corrige.
