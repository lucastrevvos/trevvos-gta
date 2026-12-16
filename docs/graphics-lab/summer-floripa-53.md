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
