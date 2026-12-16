# Summer Floripa — prova artística #53

Experimento Three.js/WebGL sobre `f5ec7fe` do PR #52, ainda sem aceite visual.
Área de estudo: 30 × 30 m, centro local aproximado X 24,3 / Z −54,2,
Banca Praça XV `way/673893585`. Sem expansão, nova mecânica ou aquisição de assets.

## Pesquisa e direção

Consulta em 14/12/2026: [experiência original](https://summer-afternoon.vlucendo.com/)
respondeu HTML sem conteúdo legível; o host de navegação integrado estava indisponível.
Não foi possível jogar a referência nem avaliar pessoalmente seu ritmo de animação.
[Portfólio do autor](https://vlucendo.com/) e
[projeto publicado pelo autor no OKAY DEV](https://okaydev.co/u/vlucendo/portfolio/summer-afternoon)
consultados. Duas imagens públicas do portfólio foram efetivamente inspecionadas:
[rua](https://media.okaydev.co/production/legacy/uploads/u/vlucendo/portfolio/summer-afternoon/222.jpg)
e [rua/praia](https://media.okaydev.co/production/legacy/uploads/u/vlucendo/portfolio/summer-afternoon/111_2024-03-30-185053_iuaq.jpg).
[Awwwards](https://www.awwwards.com/summer-afternoon.html) indisponível nesta consulta.
As conclusões abaixo são leitura visual dessas imagens, não afirmações sobre
shaders, pipeline ou implementação do autor. Nenhum código/GLB/textura foi copiado.

Brief: uma tarde acolhedora junto à banca, com turquesa, creme e verdes acinzentados,
acentos de terracota, massas orgânicas legíveis e detalhes em escala humana.

| Leitura da referência | Aplicação autoral no trecho |
|---|---|
| Silhuetas irregulares, planos largos e detalhes seletivos | Chapa curva espessa, cantos suavizados e nervuras finas na banca |
| Paleta reduzida; quentes equilibrados por verdes frios | Metal neutro, turquesa, papel creme e capas abstratas sem publicidade |
| Copas em massas sobrepostas, sem ruído de folhas em toda a superfície | Uma árvore OSM residente recebe ramos afilados e volumes facetados irregulares |
| Luz quente, sombras legíveis e distância tonal | Sol na mesma direção/hora, preenchimento suave, sombra local 2048² e névoa quente |
| Escala do personagem e espaço livre orientam exploração | Avatar de 1,75 m e circulação existentes preservados; duas vistas compartilhadas |

Referência local efetivamente observada: [Cotidiano UFSC, junho/2026](https://cotidiano.sites.ufsc.br/dona-solange-e-a-resistencia-de-uma-das-bancas-de-jornais-mais-antigas-de-florianopolis%EF%BF%BC/),
em especial [foto frontal de Maria Eduarda de Souza](https://cotidiano.sites.ufsc.br/wp-content/uploads/2026/06/Foto-Maria-Eduarda-de-Souza-4-1024x680.jpg):
curva turquesa, perfis cinza, recuo dos expositores e pedras claras/escuras no
acesso. A [foto oblíqua 30](https://cotidiano.sites.ufsc.br/wp-content/uploads/2026/06/Foto-Maria-Eduarda-de-Souza-30-1024x680.jpg)
orientou a assimetria dos painéis e o canto arredondado. As fotos 14, 26 e 34
também foram vistas; não fornecem levantamento do entorno.
[Inventário #51](praca-xv/inventory.json) e OSM pinado fornecem âncoras/footprints.
Espessuras, cores, copa/espécie e desenho/amplitude das ondas do piso são estimativas
artísticas. A foto confirma pedra portuguesa no acesso, não seu padrão exato em 900 m².
Não foram inventadas posições de bancos, postes, canteiros ou estabelecimentos.
As fotos ficaram fora do repositório e não são assets. Geometria/shader originais MIT;
OSM/DEM mantêm suas licenças próprias. Sem reprodução de pessoas ou marcas das fotos.

## Implementação e inspeção

Três técnicas: geometria agrupada por material; piso procedural preso ao mundo;
iluminação/atmosfera sem pós-processamento. A máscara do piso suaviza a borda do
quadrado e altera apenas pavimento existente. A árvore `node/9113972647` conserva
posição e colisor; as demais continuam convencionais. Paleta pertence à sessão,
geometrias ao lease. Não altera DEM, superfícies de apoio, colisões ou orçamento regional.

Inspeção inicial encontrou piso com grade mecânica e copas esféricas. A iteração
substituiu a grade por pedras irregulares com filtragem por distância, quebrou a
silhueta das copas e reduziu bevels sem contribuição visual perceptível. Foram
inspecionadas capturas reais frontais e oblíquas, não renders conceituais.

| Mesmo enquadramento / 14h / limpo / pausado / equilibrado / 1280×800 DPR1 | Convencional | Summer |
|---|---|---|
| Banca | ![Convencional](../playtests/issue-53/before-newsstand.png) | ![Summer](../playtests/issue-53/after-newsstand.png) |
| Banca e entorno | ![Convencional oblíquo](../playtests/issue-53/before-summerCorner.png) | ![Summer oblíquo](../playtests/issue-53/after-summerCorner.png) |

Manifestos antes/depois e vídeo de exploração ficam em `docs/playtests/issue-53/`.
NPCs ficam off somente nas capturas para isolar a composição; o vídeo e as medições
mantêm os NPCs existentes. Nenhum NPC novo. O vídeo inclui aproximação, colisão,
recuo, deslocamento lateral, órbita com mouse e retorno à versão convencional.

Limite artístico: a banca tem profundidade/espessuras melhores e o piso perdeu a
repetição curta; a copa agora tem uma silhueta em camadas. O cenário ainda não
alcança a coesão de Summer Afternoon: fundo convencional com fachadas repetitivas,
mudança de estilo na borda da vegetação, banca ainda muito regular e avatar/clipes
anteriores. A frente sombreada permanece escura. A névoa apenas separa planos;
não substitui uma direção integrada do fundo. Não declaramos meta 8/10 atingida.
Cabe ao PO avaliar reconhecimento, vontade de explorar e go/no-go. A3–A6 aguardam aceite.

## Reprodução

`npm run dev` → endereço Vite impresso, somente localhost.

- `/graphics-lab?art=summer`: prova jogável junto à banca.
- `/graphics-lab?view=newsstand&clock=paused&hour=14&weather=clear`: comparação convencional.
- `view=summerCorner` é o segundo enquadramento, disponível nas duas variantes.
- WASD/setas, Shift e arrastar mouse: controles existentes. Links de comparação
  restauram o preset da URL, não a posição atingida durante a caminhada.
- `/` e `/graphics-lab` convencionais preservados. `streaming=off` mantém o recorte estático.

Capturas: `TREVVOS_CAPTURE_VIEWS=newsstand,summerCorner`, executar
`scripts/capture-praca-xv.mjs <origem> before docs/playtests/issue-53` com
`TREVVOS_CAPTURE_ART=default`; repetir `after` com `summer`. Usar os manifests
para conferir presets, posição, hora, perfil e backend.

## Desempenho e recuperação do trabalho

Relatório consolidado após transferência do Codex para ChatGPT, sem modificar
o runtime de `5d623c3`. Os JSONs publicados no commit `612ceb2` registram o mesmo
commit de código, hashes das fontes idênticos, `sourceDirty: false`, câmera/posição
iguais e zero erros. Comparação entre `art=default` e `art=summer` no mesmo código,
não entre dois checkouts históricos. View newsstand, parado, perfil equilibrado,
14h/limpo, streaming, áudio e NPCs ativos; Ryzen 7 5700U/Radeon integrada,
Windows, Chromium 160.0.8195.19, ANGLE D3D11, 1280×800/DPR1, 120 ticks de
aquecimento e 480 medidos. Uma amostra por variante, sem inferência estatística.

| Métrica | Convencional | Summer |
|---|---:|---:|
| FPS (1000/média rAF) | 59,64 | 59,52 |
| rAF média / p95 / p99 / máx (ms) | 16,77 / 20,30 / 26,10 / 93,20 | 16,80 / 20,60 / 25,20 / 98,00 |
| CPU render média / p95 (ms) | 4,37 / 5,80 | 4,53 / 5,80 |
| GPU válida média / p95 (ms) | 5,48 / 10,38 | 6,07 / 12,84 |
| Amostras GPU válidas / disjoint | 480 / 0 | 479 / 0 |
| Calls / triângulos (quadro final) | 565 / 429949 | 573 / 458533 |
| Física média / p95 (ms, HUD) | 0,058 / 0,200 | 0,053 / 0,100 |
| Carga ready (ms) | 2525 | 2689 |
| Heap JS aproximado (MB decimais) | 123 | 123 |
| Recursos regionais (MiB) / pico leases | 33,28 / 4 | 34,65 / 4 |
| Maior long task medição / aquecimento (ms) | 82 / 1014 | 92 / 1157 |

Fontes: [convencional](../playtests/issue-53/before-world.json) e
[Summer](../playtests/issue-53/after-world.json). Nesta vista local ambos
ficaram dentro dos limites CPU 6/12 ms e GPU 12/24 ms média/p95; isto não
valida o orçamento em toda a cidade. A variante acrescenta 8 calls, 28.584
triângulos, aproximadamente 1,37 MiB de recursos regionais e 0,59 ms à GPU
média observada. Picos iniciais acima de 1 s permanecem. Heap não é VRAM;
não há garantia de 60 FPS nem atribuição causal isolada.

[Inspeção registrada](../playtests/issue-53/summer-inspection.json): ambas
as variantes partiram de (18,00; 3,24; -45,00) e pararam na colisão da banca
em (22,26; 3,94; -51,65). Quatro regiões residentes, sem erros nem pedidos
externos registrados. O arquivo é evidência do roteiro Playwright recuperado,
não um log completo de execução da suíte. [Vídeo recuperado](../playtests/issue-53/summer-gameplay.webm).
Os manifestos de captura confirmam mesmos presets e posição para as duas vistas.

### Revisão da recuperação

As capturas reais foram revisadas após a publicação: a banca tem mais detalhes,
o piso possui pedras irregulares e a copa é mais volumosa. Ainda há contraste
abrupto entre estilos de árvores, fundo urbano genérico e repetitivo, sombra
frontal escura e escala/identidade artística do avatar não integrada. A variante
é uma primeira iteração, não evidência de qualidade equivalente ao alvo.
Não foram executados novos testes locais durante a recuperação. O commit de
implementação inclui teste unitário de footprint, terreno, ownership e descarte
e teste Playwright de exploração/colisão/retorno ao convencional. CI do PR
experimental verificará `npm run check`; resultados da suíte local completa
não foram recuperados. Não houve nova medição, mudança de mapa ou merge.
Homologação humana e eventual iteração visual adicional ainda pendentes.

## Iteração 2 — Praça XV inteira (16/12/2026)

O PO alterou o escopo: não basta o estudo de 30×30 m da banca. A praça toda
é a unidade artística, sem expansão geográfica. Commit de implementação
`f09ac611` inicia a transição; a versão convencional permanece disponível.

Referências de observação (não incorporadas como assets):
- https://ocp.news/cotidiano/pesquisadores-revelam-a-origem-da-figueira-da-praca-xv-em-floripa — fotografia da Figueira, 2024, troncos, galhos, apoios e sombras.
- https://guia.melhoresdestinos.com.br/praca-xv-de-novembro-65-812-l.html — mosaicos, vegetação, bancos e grades.
- https://commons.wikimedia.org/wiki/File:Pra%C3%A7a_XV_de_Novembro_%28Florian%C3%B3polis%29_by_K%C3%A1tia_C._Oliveira_02.jpg — jardim e Figueira, fotografia de 2023.
- https://noticias.ufsc.br/2024/05/pesquisadores-da-ufsc-finalizam-sequenciamento-genetico-da-figueira-da-praca-xv/ — identificação da Figueira e contexto das palmeiras.

O polígono OSM way/130549883 possui quatro pontos de árvores no snapshot
interno (incluindo a Figueira) e diversos caminhos. As fotos mostram uma
cobertura vegetal muito mais rica. Não há contornos completos dos canteiros
no levantamento versionado. `plazaLandscape.ts` propõe áreas plantadas
**inferidas** de faces simples fechadas entre caminhos mapeados, retirando
corredores de circulação e footprints relevantes. Não é levantamento real
dos canteiros, nem afirmação sobre espécie/posição de cada planta. O
revestimento e a vegetação rasteira são visuais, sem novos colisores ou
alterações do DEM. Os canteiros deverão ser substituídos por contornos
verificados; não instalar cercas nem impedir circulação antes dessa validação.

O pavimento artístico agora cobre toda a praça e transiciona suavemente
para o contexto próximo; o padrão das pedras continua aproximado. As árvores
mapeadas no polígono recebem copas orgânicas com normais suavizadas, e a
Figueira preserva sua estrutura/apoios e usa o novo tratamento de copa.
A paleta do contexto e o preenchimento luminoso foram ajustados somente no
modo Summer. A aparência das fachadas, monumentos e demais equipamentos
continua pendente de refinamento baseado em referências. A entrada padrão
Summer passa a usar o preset da praça; os demais pontos continuam disponíveis.

**Validação pendente:** os benchmarks, capturas e vídeo anteriores deste
relatório correspondem exclusivamente a `5d623c3`. Não são evidência do
novo código. O teste unitário foi atualizado para verificar a seleção de
árvores reais, canteiros inferidos dentro da praça, limite da vegetação,
igualdade física e ciclo de vida. Não executei localmente nem capturei
render do novo commit; aguardar CI e playtest, medir custos antes de aceitar.
Nenhuma afirmação de realismo alcançado, FPS ou aprovação visual nesta iteração.

## Iteração 3 — Direção A: jardim estilizado (16/12/2026)

Decisão do PO: reconstrução estilizada da Praça XV inteira inspirada na
qualidade artística de Summer Afternoon. A opção B (materiais/visual mais
realistas) só será considerada se a direção A não agradar. Sem expansão,
Blender obrigatório, serviços pagos ou alterações da física.

Primeira intervenção estrutural na camada de renderização (commit `937d92a`
e correção subsequente de orientação das folhas e amostragem de textura):

- Copas fechadas substituídas por geometria de folhas individuais, com nervura,
  orientação e tonalidades autorais, compartilhada por instancing. 144 folhas
  (576 triângulos) por volume próximo e 56 (224 triângulos) por volume distante.
  Árvores existentes e Figueira mantêm âncoras; não são inseridas novas árvores
  em posições não levantadas. Sem animação de vento nesta revisão.
- Figueira: tronco central volumoso, raízes e ramos afilados, copa mais alta e
  irregular, mantendo o colisor da base e as âncoras das escoras anteriores.
  Referências de contexto e espécie: [UFSC, 14/05/2024](https://noticias.ufsc.br/2024/05/pesquisadores-da-ufsc-finalizam-sequenciamento-genetico-da-figueira-da-praca-xv/)
  e [Prefeitura, revitalização de 2026](https://www.floripa.sc.gov.br/radio/noticia.php?id=86).
  A geometria é interpretação estilizada, não scan nem reprodução da nova
  estrutura de sustentação anunciada em 2026.
- Piso: relevo procedimental em espaço do mundo, alinhado às juntas das pedras,
  com atenuação por distância. Não altera alturas físicas ou desenho medido.
- Iluminação: mapa de radiância exterior original 128×64, gerado em memória,
  para iluminação/reflexo indireto nos materiais PBR. Intensidade acompanha
  hora e nebulosidade; sol direcional permanece responsável pelas sombras.
  Não é HDRI fotográfico. Filtragem do ambiente pelo Three.js, sem download,
  descartado ao encerrar sessão.
- Testes de geometria determinística, limites e radiância; regressão física
  existente preservada. Corrigido descarte de geometrias de canteiros no abort.

O cenário convencional permanece disponível. Essa é uma intervenção no
paisagismo e na renderização da praça inteira, **não uma homologação da
reconstrução completa**. Ainda faltam a revisão de monumentos, equipamentos,
fachadas, mobiliário e levantamento da arborização/canteiros. Capturas e
benchmarks históricos acima não validam esta revisão. CI, teste de shader
em navegador real, comparação visual e desempenho no computador do PO
são necessários. Nenhuma promessa de realismo atingido ou de 60 FPS.
