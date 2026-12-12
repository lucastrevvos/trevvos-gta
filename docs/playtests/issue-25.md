# Praça XV — refinamento visual (#25)

O Playtest #006 (14/14, nota gráfica 7/10) homologou **a entrega anterior** e
aprovou Three.js como direção principal. Este novo refinamento requer aceite do
Product Owner; não foi atribuída nova nota gráfica nem realizado merge.

## Homologação local

```powershell
git fetch origin
git switch feat/25-praca-xv-identity
npm ci
npm run dev
```

Abra <http://127.0.0.1:5173/graphics-lab>, ou a porta informada pelo Vite. A
aplicação permanece disponível localmente. `/` preserva a prova MapLibre.
**Laboratório e fontes → Ponto de observação** acessa três vistas de inspeção:

- [Catedral](http://127.0.0.1:5173/graphics-lab?view=cathedral): torres, relógio,
  pórticos, molduras e telhado. Caminhe e orbite para avaliar profundidade.
- [Palácio](http://127.0.0.1:5173/graphics-lab?view=palace): cores, pilastras,
  vãos em arco, balcões, cornijas e balaustradas.
- [Figueira](http://127.0.0.1:5173/graphics-lab?view=figueira): raiz/troncos,
  galhos horizontais, folhagem recortada, apoios e cercamento.

Clique **Explorar cenário**. WASD/setas caminham a 1,5 m/s; Shift corre a 4,5 m/s;
arrastar orbita e roda altera distância. Confira parada em obstáculos e deslize
lateral, transição idle/walk/run, blur, minimapa, atribuição, perfil leve e sombras.
A Figueira agora protege a base/cercamento e seus apoios; não atravesse esses
volumes. O limite e as demais colisões continuam os do recorte anterior.

## Capturas reais nas mesmas condições

| Vista | Antes (#23) | Depois (#25) |
| --- | --- | --- |
| Praça / caminhada | ![Antes, praça](issue-25/before-plaza.png) | ![Depois, praça](issue-25/after-plaza.png) |
| Catedral | ![Antes, catedral](issue-25/before-cathedral.png) | ![Depois, catedral](issue-25/after-cathedral.png) |
| Palácio | ![Antes, palácio](issue-25/before-palace.png) | ![Depois, palácio](issue-25/after-palace.png) |
| Figueira | ![Antes, figueira](issue-25/before-figueira.png) | ![Depois, figueira](issue-25/after-figueira.png) |

São capturas da aplicação, sem composição ou imagem gerada. Base: `main`
`55cd6af488772790e3d4e30c1b5418549070cd5a` (squash PR #24). Uma worktree separada
serviu a versão anterior em 5174 com **somente o mesmo módulo/seletor de vistas e
inicialização da pose**; geração, materiais e iluminação eram os originais da #23.
A imagem anterior não foi recriada com o código artístico novo.

Viewport 1280×800, DPR1, AMD/D3D11, perfil equilibrado, sol ligado, jogador parado,
mesma origem/ponto/yaw/pitch/distância, espera de 1,8 s após entrada. O sol continua
com mesma posição relativa, intensidades, exposição e ambiente. Não se alterou
luz/câmera entre os lados para favorecer uma imagem. Nova geometria naturalmente
altera sombras e silhueta. [Manifest antes](issue-25/before-views.json) e
[manifest depois](issue-25/after-views.json) registram poses, posição geográfica,
backend e SHA-256 do preset; as posições do jogador são iguais.

Para reproduzir com os dois servidores preparados:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $env:TEMP 'trevvos-gta-playwright'
node scripts/capture-praca-xv.mjs http://127.0.0.1:5174 before
node scripts/capture-praca-xv.mjs http://127.0.0.1:5173 after
```

O script requer Node 24 e Chromium instalado pelo Playwright. O teste de navegador
compara posições/presets com o manifest anterior, valida um canvas e gera novas
capturas no preview, além de testar o seletor e a colisão junto à Figueira.

## Vídeo real de gameplay

[WebM/VP9, 22,44 s, 960×600 a 25 fps](issue-25/gameplay.webm), gravado na
aplicação em desenvolvimento com StrictMode. Mostra caminhada/corrida até um
obstáculo da Figueira, parada, movimento lateral, órbita e inspeção dos prédios.
As transições entre marcos usam os pontos de observação; não simulam uma viagem
contínua pela cidade. [Metadados e eventos](issue-25/gameplay.json): Chromium
160.0.8195.19, AMD/D3D11, um canvas, nenhum erro JavaScript ou pedido externo.
O vídeo ocupa 5.901.424 bytes no repositório e não é carregado pelo jogo.

## Verificações

```powershell
npm run check
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $env:TEMP 'trevvos-gta-playwright'
npx playwright install chromium
npm run test:e2e
```

Lint sem avisos, typecheck, **93 testes em 17 arquivos**, verificação byte a byte
do GLB e build aprovados. Os quatro novos testes cobrem âncoras/footprints,
orientação exterior, limites de altura/batches, colisões e pontos de inspeção
livres. O GLB permanece 54.808 bytes, 17 meshes, oito materiais e 1,75 m.
Dependências e lockfile não mudaram; não foi necessário novo `npm ci` local.

Rodada final, após ajuste da base dos postes: **21/21 cenários Playwright
aprovados em 5,3 min**. Inclui sete cenários do Lab e 14 regressões da prova
MapLibre. `check` também foi repetido com sucesso sobre o código final.

O build mantém o aviso de chunks >500 kB de Three/MapLibre. Rotas continuam lazy;
o Lab não importa MapLibre para o mundo. Resultados finais de Playwright e CI
são apresentados no PR; a execução do navegador inclui todas as regressões.

## Benchmark comparável

Mesmo Ryzen 7 5700U / AMD Radeon integrada (driver 30.0.13014.8), Windows,
Chromium Playwright, backend `ANGLE AMD Radeon / D3D11`, 1280×800 DPR1 e sem CPU
throttling. O teste usa flags D3D11 no Windows, sem impô-las ao aplicativo. Não
é celular físico, WebGPU nem SwiftShader. A tela/cadência de 60 Hz limita a
interpretação: 60 FPS não mede margem de GPU disponível.

Rodada **antes** executada nesta issue, antes de alterar geração/materiais, com
o mesmo teste de perfis da #23. Cada perfil navega de novo, parte da origem e
caminha para leste por 3,5 s; janela móvel de até 120 frames. O ensaio **depois**
repete o procedimento. Calls/triângulos incluem shadow pass, pois `renderer.info`
é zerado antes de cada frame. JSON bruto: [antes](issue-25/before-performance.json).

| Perfil | FPS antes → depois | Frame médio antes → depois | p95 antes → depois | Calls antes → depois | Triângulos antes → depois | Carga antes → depois |
| --- | --- | --- | --- | --- | --- | --- |
| Equilibrado, sombra 1024 | 60 → 60 | 16,67 → 16,67 ms | 16,80 → 16,70 ms | 239 → 282 | 304.502 → 532.793 | 323 → 750 ms |
| Leve, sem sombra | 60 → 60 | 16,67 → 16,67 ms | 16,80 → 16,80 ms | 159 → 164 | 285.770 → 399.677 | 334 → 817 ms |
| Alto, sombra 2048 | 60 → 60 | 16,67 → 16,67 ms | 16,80 → 16,70 ms | 239 → 284 | 304.502 → 533.541 | 312 → 808 ms |
| Leve, só ambiente | 60 → 60 | 16,67 → 16,67 ms | 16,80 → 16,80 ms | 159 → 164 | 285.770 → 399.677 | 340 → 791 ms |

[Dados brutos depois](issue-25/after-performance.json). A meta foi preservada
nesse ensaio, mas houve regressões de orçamento: equilibrado +18,0% de calls,
+75,0% de triângulos incluindo sombra, carga +427 ms. No perfil leve, +3,1% de
calls e +39,9% de triângulos. Heap aproximado passou de 35,1 para 68,0 MB;
isso não é medição de memória retida após GC nem prova de vazamento/residência.
O custo de construção, geração de texturas e shaders está incluído na carga,
sem atribuição individual por profiler.

Sombras acrescentam agora cerca de 118–120 chamadas e 133 mil triângulos de passes,
contra 80 / 18.732 na base. Elas incluem raízes/galhos, recorte de folhas e fachadas
detalhadas. Alto não melhora a cadência limitada a 60 Hz neste ensaio. Não se
pode concluir custo GPU equivalente ou margem suficiente para expandir o mapa.
Batching reduziu o número de chamadas por detalhe; não elimina custo de geometria,
alpha test, iluminação ou geração inicial.

Uma [rodada exploratória anterior](issue-25/exploratory-performance.json), com a
mesma aparência, registrou 60 FPS, 284 calls e cargas de 1,06–1,38 s nos perfis
completos/leve. Diferenças pequenas de calls/triângulos surgem de culling e do
instante da amostra publicada; carga varia com cache, compilação e GC. Não
selecionamos um tempo como garantia. Nas quatro vistas estáticas, a rodada final
registrou 60 FPS, p95 16,7–16,8 ms; 251–348 calls / 461.920–564.813 triângulos.
Primeira carga 2.078 ms, demais 905–925 ms. [Bruto por vista](issue-25/landmark-performance.json).

O teste de responsividade MapLibre/Three no mesmo backend mediu mediana 16,7 ms
e p95 16,7 ms em ambos. São cenas/câmeras diferentes; não é comparação
de throughput puro. Em viewport 390×844, **GPU desktop**, DPR1 e perfil leve:
56,5 FPS, frame médio 17,69 ms, p95 16,8 ms, 88 calls, 394.789 triângulos,
carga 871 ms e heap aproximado 97,4 MB. Janela curta de estabilização, sem CPU
throttle; p95 menor que média pode decorrer de poucos outliers. Não é validação
de celular físico. [Amostra móvel](issue-25/mobile-performance.json).

Inputs de dados/GLB continuam 197.030 + 2.351 + 54.808 = **254.189 bytes** locais
sem compressão HTTP. Nenhum arquivo de fotografia/modelo externo foi acrescentado.
Texturas originais são geradas em memória: nove imagens RGBA de 256², cerca de
2,36 MB de arrays base (sem mipmaps/overhead; isso não mede VRAM), contra cinco
de 128² na base. Build: chunk Lab **55,09 kB / 21,51 gzip** (antes 43,63 / 16,95),
chunk Three/avatar **659,66 / 166,37 gzip** (antes 655,99 / 165,32). Entrada
221,57 / 69,56 gzip e CSS Lab 4,47 / 1,53 gzip permanecem equivalentes. Fotos de
referência não compõem esses bytes.

Frame time é intervalo rAF, não temporização GPU. Carga é sessão até primeiro
frame, possivelmente com cache local aquecido; não cold start em rede móvel.
Heap Chromium é aproximado, sujeito a GC, não VRAM. Perfis não mudam DPR neste
host DPR1. CPU `render()` não permite estimar duração real do shader.

## Limitações e decisões

- Nenhuma nova rua, footprint, estabelecimento ou região. Os JSON geográficos
  permanecem idênticos; somente aparência e obstáculos novos da árvore mudam.
- Catedral e Figueira não possuem levantamento 3D/altura suficiente. Torres em
  torno de 27 m, copa/galhos, apoios, cerca e detalhes são estimados. Palácio usa
  altura OSM de 10 m como envelope aproximado e dois pavimentos informados.
- Ornamentos foram reduzidos a formas originais reconhecíveis. Não há cópia de
  esculturas, brasão, texturas fotográficas ou reconstrução arquitetônica precisa.
  Piso sinuoso é estudo original, não réplica do mosaico histórico.
- Fachadas baixas próximas ganham detalhes; prédios altos permanecem simples.
  O mapa não foi expandido. DEM grosseiro, rampas e calçadas aproximadas continuam
  sendo limites de fidelidade; não foi inventada topografia para escondê-los.
- Colisões são básicas: sem interiores, colisão por folha ou simulação botânica.
  Oclusão da câmera é conservadora. Não se implementou física, IK ou veículos.
- Texturas 256², batching por material e instancing limitam custo; alpha test e
  novas sombras têm custo real. Não se garante 60 FPS em outro hardware, maior
  resolução, renderização por software ou celular físico.

[Fontes visuais/licenças e decisões arquiteturais](../graphics-lab/refinement-25.md).
Sem compras, serviços, credenciais, missões, economia, KM One, clima real,
multiplayer ou backend. As demais issues não foram alteradas.
