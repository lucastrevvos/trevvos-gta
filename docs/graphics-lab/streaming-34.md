# G6 — orçamento e diário técnico

Baseline imutável: `7a056877b26cab8e175abde592a8b433e51c076c` (PR #33).
Antes de ampliar, três repetições intercaladas do replay de colisão a 60 Hz,
1280×800 DPR1, Chromium/D3D11, perfil balanced, mesmo avatar/câmera/sol.
Dados brutos: `docs/playtests/issue-34/baseline/`.

| Amostra | GPU média / p95 ms | Calls | Triângulos |
| --- | --- | --- | --- |
| Otimizado 1 | 5,843 / 11,439 | 380 | 302.971 |
| Exaustivo 1 | 7,813 / 14,879 | 298 | 593.687 |
| Otimizado 2 | 5,667 / 9,623 | 380 | 302.971 |
| Exaustivo 2 | 7,508 / 14,194 | 298 | 593.687 |
| Otimizado 3 | 8,282 / 15,704 | 380 | 302.971 |
| Otimizado low | 5,104 / 8,546 | 280 | 188.026 |

A regressão de +45,5% da #32 não se reproduz consistentemente. A dispersão
impede atribuí-la somente a LOD. Partições/proxies reduzem triângulos, mas
aumentam submissões; no replay há transições e duas geometrias durante fades.
Low remove sombras e reduz DPR máximo (DPR1 nesta medição), mantendo LOD:
reduz 100 calls e 114.945 triângulos, demonstrando custo do passe de sombras.
Não desativamos sombras nem simplificamos os três marcos para esconder custos.

Orçamento de investigação para a expansão mínima: GPU média ≤12 ms, p95 ≤24 ms;
CPU física média ≤1 ms, p95 ≤2 ms; CPU render média ≤6 ms, p95 ≤12 ms;
≤650 calls / ≤650 mil triângulos balanced; até 6 regiões residentes (incluindo
dependências), 2 cargas concorrentes, 1 construção por vez; até 12 MiB de
payload regional residente e heap aproximado ≤256 MiB após aquecimento.
Carga inicial ≤5 s quente; construção regional medida e explicitada separadamente.
Esses tetos são critérios desta máquina, não garantia de 60 FPS ou VRAM.
Se excedidos persistentemente, reduzir o entorno/prefetch antes de expandir área.

## Dados e reprodução

Aquisição explícita de um único extrato OSM delimitado em 12/12/2026 UTC:
`-48.5563,-27.6015,-48.5474,-27.5957`. O source sanitizado versionado contém
1.676 feições selecionadas no extrato adquirido antes da mescla; IDs já homologados
são preservados literalmente. O empacotador seleciona 1.650 entidades que intersectam
a grade/halo finitos, incluindo prédios cujo centro está fora mas footprint entra nela.
O envelope jogável é a interseção com o extrato adquirido; partes vazias da grade
não autorizam caminhar além dos dados. São 12 payloads, 2.551.223 bytes no total,
sem incluir o catálogo. O runtime nunca baixa o source completo.

```powershell
# Aquisição opcional/expressa; NÃO é necessária para executar nem reproduzir.
$headers = @{ 'User-Agent' = 'TrevvosGraphicsLab/0.2 (github.com/lucastrevvos/trevvos-gta)' }
Invoke-WebRequest 'https://api.openstreetmap.org/api/0.6/map?bbox=-48.5563,-27.6015,-48.5474,-27.5957' -Headers $headers -OutFile "$env:TEMP/trevvos-centro.osm"
Invoke-WebRequest 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/1495/2374.png' -Headers $headers -OutFile "$env:TEMP/trevvos-terrain.png"
python scripts/geography/prepare_regions.py --capture "$env:TEMP/trevvos-centro.osm" "$env:TEMP/trevvos-terrain.png"
# Reprodução offline determinística a partir do source sanitizado versionado:
python scripts/geography/prepare_regions.py
python scripts/geography/prepare_regions.py --check
```

O XML bruto fica fora do repositório. O source contém apenas tags selecionadas,
geometria, IDs/versões, hashes e proveniência; sem identidades/contatos de autores.
Captura registra a data UTC, sem inventar hora de aquisição. Revise mudanças de
topologia/licenciamento antes de atualizar. JSONs são ordenados e reproduzíveis;
catálogo traz bytes/SHA de cada arquivo, verificados antes da geração do mundo.

**Licenças:** dados OSM e base derivada continuam
[ODbL](https://www.openstreetmap.org/copyright), inclusive uso comercial e
redistribuição com atribuição e obrigações da base derivada. Os arquivos editáveis
regionais e o source estão disponíveis no repositório público; não são assets MIT.
DEM é o mesmo Terrarium Mapzen/Tilezen e créditos USGS/NOAA já documentados em
[fontes](sources.md) e no aviso distribuído. A grade de 4 m é reamostragem, não
um levantamento de 4 m nem relevo municipal preciso. O snapshot anterior mantém
suas amostras como fonte dentro do núcleo; a extensão usa o mesmo PNG Terrarium.
Nenhuma altura foi editada para tornar a caminhada conveniente.

GeoPortal municipal/MDT estadual não foram incorporados: permanecem as limitações
de redistribuição/acesso descritas na investigação original. Nenhuma requisição
OSM/DEM/OpenFreeMap é feita durante gameplay do Lab; o MapLibre preservado usa
seu provedor anterior ao abrir `/`.

## Geografia, propriedade e projeção

Origem WGS84 preservada `[-48.54975,-27.59750]`, altitude DEM 13,496 m, X leste,
Y cima, −Z norte. Células são `floor((eixo+128)/256)`, com Praça XV no centro
da célula `0:0`. Propriedade é pelo centro do bbox real de cada entidade, ID
estável OSM; prédios/árvores só são desenhados pelo proprietário, nunca cortados.
Na borda externa, proprietários fora da grade são atribuídos à célula limítrofe
mais próxima, mantendo a âncora intacta. A lista `owned` explicita essa regra.
Um teste que falhou com `way/471322092` motivou essa correção: centro fora do
recorte não pode eliminar um footprint que entra nele.
Os vizinhos carregam referências aos mesmos footprints completos (halo físico
de 12 m), preservando rings/holes. Duplicação de referências em índices não
duplica entidades: a broad phase deduplica por ID antes dos sweeps.

O halo físico copia geometria normalizada, em vez de depender transitivamente
do carregamento de todos os donos vizinhos. Dependências de tiles obrigatórias
prenderiam a pequena grade inteira na RAM. Os IDs/proprietários ficam explícitos
em `references`; não são modelos diferentes para o mesmo prédio. O gerenciador
também suporta dependências diretas de recursos, testadas, mas o catálogo atual
usa halos autossuficientes. Modelo visual pode ser substituído sem alterar sua
âncora geográfica. Um proprietário muito distante de um footprint enorme exigirá
um pacote de entidade próprio antes de outra expansão; não é suportado implicitamente.

Ruas usam os segmentos originais e sua tesselação canônica; triângulos são
recortados exatamente na grade, inclusive calçadas/kerbs. Superfícies poligonais
são trianguladas com seus holes antes do recorte. O DEM usa uma única malha
canônica de 4 m, com halo de elevação de 128 m para gradientes/bases de prédios.
Testes comparam todas as amostras das bordas compartilhadas a 1 µm de tolerância
numérica (não acurácia física). A malha desenhada usa os mesmos valores do apoio.

A projeção afim antiga foi comparada com ECEF→ENU independente, conforme
[PROJ/EPSG 9837](https://proj.org/en/stable/operations/conversions/topocentric.html).
Nos cantos deste recorte, erro horizontal calculado fica abaixo de 8 cm; round-trip
fica abaixo de 1 µm numérico. Em deslocamentos diagonais de 10 km o erro excede
5 m, e em 50 km excede 100 m: **não serve silenciosamente para a ilha inteira**.
O parser rejeita células além de 1.500 m por eixo. A próxima expansão longa
precisa de projeção/rebase validado; o DEM mantém sua referência vertical original,
sem conversão geoidal certificada. Precisão matemática não certifica o OSM/DEM.

## Streaming, física e recursos

`RegionStreamer` é independente de React/Three. Estados unloaded (ausente),
loading, staged, ready e error. Carrega primeiro a célula do jogador, depois
proximidade e posição prevista 4 s pela velocidade. Prefetch 145 m, unload 210 m;
histerese evita alternância na borda. Slots de cache são recuperados quando a
prioridade exige. Limites: 2 requests, 1 gerador incremental, 6 leases, 64 MiB
estimados de buffers/dados retidos. O gerador cede a cada oito feições. Não há
workers, nova dependência ou motor físico adicional nesta entrega.

O catálogo é leve; cada payload é buscado/validado independentemente. Só após
terreno, visuais e índices completos a região fica staged. `commit()` ativa ou
retira conjuntos inteiros antes da atualização da física a 120 Hz. Suporte sob
o jogador é protegido. Toda região sem recursos prontos gera um colisor de guarda;
a consulta conservadora inclui todo o sweep, raio e slides entre regiões. Falha
não abre passagem. Retry explícito substitui error por loading sem mover o corpo.
Aborts invalidam geração/respostas obsoletas; resultados tardios são liberados.

Paleta/PBR/mapas procedurais são compartilhados por toda a sessão. Geometrias,
instâncias e materiais de fade/depth são privados por lease e descartados por
identidade, inclusive níveis invisíveis. Texturas emprestadas sobrevivem ao unload;
o pool é liberado uma vez no encerramento. A estimativa inclui buffers/matrizes e
bytes dos payloads; não inclui todo overhead JS, programas do driver nem VRAM.
Há temporariamente um pacote em construção além dos recursos já retidos; o teto
de retenção não é um limite absoluto de memória do processo. Heap quantizado do
Chromium é registrado separadamente. Testes finitos não provam ausência universal
de vazamento.

Índices de 16 m e batches/LOD de 64 m permanecem locais à região. Física nunca
depende do LOD. O minimapa reaproveita apenas feições residentes, sem novo renderer
ou fetch cartográfico. HUD/snapshots continuam em 4 Hz; diagnósticos mostram estados,
tempos, bytes, pico, pendências e descartes. A referência visual continua regional;
`?streaming=off` é a comparação estática original, não um benchmark da cidade expandida.

## Alfândega e Mercado

Footprints `way/156314044` e `relation/2995576`, incluindo o pátio/holes do Mercado,
permanecem nas coordenadas originais. A aparência segue referências reais:
[Casa da Alfândega restaurada, IPHAN / Victor Maciel–MTur](https://www.gov.br/iphan/pt-br/assuntos/noticias/iphan-investe-r-5-8-milhoes-no-restauro-da-casa-da-alfandega-em-florianopolis-sc/Imagem1.jpg),
[requalificação do Largo, Prefeitura](https://redeplanejamento.pmf.sc.gov.br/pt-BR/projetos/largo-da-alfandega)
e [vista do Mercado](https://letsflyaway.com.br/roteiro-centro-historico-florianopolis/).
As fotografias foram consultadas, não copiadas para o projeto nem usadas como
texturas. O site IPHAN indica CC BY-ND; não presumimos licença para adaptações
fotográficas. A licença das fotos não foi transferida aos modelos.

Modelos/texturas são originais MIT: arcadas, óculos, pilastras/cornijas, pavilhão
central/frontão da Alfândega e volumes elevados do Mercado. Cornijas estimadas
em 4,8/6 m quando não há alturas/níveis tagueados; contagens, ornamentos e telhados
são interpretações, sem levantamento/fachadas/interiores exatos. Marcas comerciais
e fotografias proprietárias não viraram assets. Toda decoração nova é consolidada
por material para não multiplicar draw calls por janela. O Largo conserva seu
polígono real; mosaico/textura e mobiliário não cadastrado continuam artísticos.

## Desempenho e limites

A ablação observacional de fades instantâneos deu 7,950/14,071 ms GPU; não
melhorou consistentemente a faixa do baseline. Não foi levada ao produto: manter
histerese/transições evita popping. O replay estático final voltou exatamente a
380 calls / 302.971 triângulos, 6,986/12,317 ms GPU (mesma posição/câmera).
O replay com regiões ativas teve 442 calls / 413.563 triângulos e GPU
11,176/21,674 e 9,409/16,229 ms em duas repetições. Há mais cenário disponível,
não um ganho de GPU por expansão; segue dentro do orçamento desta referência,
com margem estreita. Nenhum aumento adicional foi realizado.

Após as correções de propriedade externa/orientação dos pavilhões, as amostras
finais `release-1/2` mantêm 442 calls / 413.563 triângulos: GPU
9,068/19,443 e 8,017/16,100 ms. Física 0,102/0,200 ms, aproximadamente
1,66 candidatos de colisão e 9,24 de superfície por frame medido. CPU render
6,244/10,500 e 6,279/10,000 ms: **a média excede a meta de 6 ms em 4,7%**,
embora p95/GPU/física/calls permaneçam nos tetos. Não apresentamos esse item
como aprovado nem ampliamos mais a área: permanece o corredor mínimo experimental.
Futuro crescimento exige reduzir submissões/custo CPU ou rever o orçamento
com nova homologação, em vez de extrapolar simplesmente os 60 FPS observados.

60 FPS não é garantia: shaders e construção de uma feição complexa ainda podem
gerar long tasks, embora o gerador ceda entre lotes. Futuras expansões exigem
medir e, se necessário, pré-processar geometria/usar workers e compilar shaders
fora do caminho crítico. Não adicionar isso sem evidência. O relatório de
homologação registra o percurso natural, timings, hitches e limitações reais.
