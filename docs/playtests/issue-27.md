# Humano articulado e animações naturais — #27

O Playtest #007 homologou a entrega anterior (#25/PR #26), 12/12, nota 7/10.
Este personagem é uma nova entrega e aguarda homologação; não há merge autorizado.

## Homologação

```powershell
git fetch origin
git switch feat/27-human-character
npm ci
npm run dev
```

Abra <http://127.0.0.1:5173/graphics-lab>, ou a porta Vite. Clique **Explorar
cenário**. WASD/setas caminham a 1,5 m/s, Shift corre a 4,5 m/s, arrastar orbita,
roda aproxima/afasta. Solte as teclas para observar repouso/respiração. Inverta
direção e compare giro e movimento dos pés. Colisões, mapa e câmeras são os mesmos.

Em **Laboratório e fontes**, **Personagem de comparação** escolhe humano ou
original (reinicia sessão). Falha do humano/texturas usa o original com aviso e
botão para tentar novamente. A prova MapLibre em `/` permanece com o original.
Use os mesmos pontos de observação/perfis para comparar. Não há customização.

## Comparação visual real

Base: `main` após squash PR #26, `d4cf14f`. Antes: avatar original na implementação
homologada; depois: humano na mesma geografia. Viewport 1280×800, DPR1, mesmo
AMD/D3D11, luz fixa, perfil equilibrado, mesmas poses de câmera e coordenadas.
Manifests: [antes](issue-27/before-views.json), [depois](issue-27/after-views.json).
Modelos têm poses de repouso diferentes; isso não altera a posição do jogador.

| Vista | Antes | Depois |
| --- | --- | --- |
| Praça | ![Original, praça](issue-27/before-plaza.png) | ![Humano, praça](issue-27/after-plaza.png) |
| Catedral | ![Original, catedral](issue-27/before-cathedral.png) | ![Humano, catedral](issue-27/after-cathedral.png) |
| Palácio | ![Original, palácio](issue-27/before-palace.png) | ![Humano, palácio](issue-27/after-palace.png) |
| Figueira | ![Original, figueira](issue-27/before-figueira.png) | ![Humano, figueira](issue-27/after-figueira.png) |
| Inspeção próxima | ![Original, inspeção](issue-27/portrait-original.png) | ![Humano, inspeção](issue-27/portrait-human.png) |

As duas inspeções próximas usam o seletor no código atual: mesmo início, drag de
628 px (yaw 3,14 rad), pitch 0,35 e distância limitada a 2,5 m. As quatro vistas
“antes” vieram do código anterior, antes da integração. Capturas não são imagens
geradas ou composição. O script de vistas agora aceita destino opcional:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $env:TEMP 'trevvos-gta-playwright'
node scripts/capture-praca-xv.mjs http://127.0.0.1:5173 after docs/playtests/issue-27
```

[Vídeo real de gameplay](issue-27/gameplay.webm) e
[metadados/eventos](issue-27/gameplay.json): repouso, caminhada, corrida, parada,
inversão de direção e órbita. [Caminhada](issue-27/walk.png) e
[corrida](issue-27/run.png) também foram capturadas na aplicação.
WebM/VP9, 960×600 a 25 fps, **12,88 s**, 4.463.786 bytes. Foi removido o começo
de carregamento/ajuste de câmera (12,5 s), sem alterar a sequência de ações.
Os eventos registram 0 / 1,5 / 4,5 m/s e os respectivos pesos de blending.

## Verificações

```powershell
npm run check
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $env:TEMP 'trevvos-gta-playwright'
npx playwright install chromium
npm run test:e2e
```

`check`: lint sem avisos, typecheck, Vitest, GLB original reproduzível,
`asset:human:check` e build. Foram adicionados 11 testes com rig/asset reais:
55 juntas e pesos de skinning, 1,75 m, blending, fase/cadência, giro curto,
delta/parada, apoio em plano, descarte de mixer/Skeleton, validação, abort tardio
e fallback. **104 testes em 19 arquivos passaram.**

O teste de contato limita deslocamento entre amostras do tornozelo a menos de
8 mm por frame em fases planas de apoio a 60 Hz, com movimento da raiz incluído.
Não mede cada vértice da sola nem garante contato em declives/transições.

O GLB original continua 54.808 bytes, 17 meshes, oito materiais e 1,75 m. O novo
check valida SHA do GLB humano e reproduz o run/calibração offline. Não mudou
nenhuma dependência ou lockfile. Vendor excluído do lint é somente código upstream
sem edição, acompanhado de licenças; o código próprio é verificado normalmente.

Playwright inclui os 21 cenários anteriores e dois de humano/blending/fallback.
Os seletores de status são exatos para distinguir “Visual do personagem” de
“Direção visual do personagem”. **Rodada final: 23/23 aprovados em 6,4 min**,
incluindo as regressões MapLibre. Captura em Vite/StrictMode confirmou um canvas,
nenhum erro JavaScript e nenhum pedido externo durante o gameplay do Lab.

## Método e orçamento

Mesmo desktop da #25: Ryzen 7 5700U, Radeon integrada, driver 30.0.13014.8,
Windows, Chromium Playwright, 1280×800 DPR1, sem CPU throttle, backend AMD D3D11.
Usamos flags D3D11 no teste Windows, sem impô-las ao aplicativo. Não é SwiftShader
nem celular físico. Antes e depois são novas navegações por perfil, mesma origem,
câmera e caminhada para leste por 3,5 s. Janela móvel de até 120 rAF, p95,
`renderer.info` zerado a cada frame incluindo sombras. Dados:
[antes](issue-27/before-performance.json), [depois](issue-27/after-performance.json).

| Perfil | FPS antes → depois | Frame médio | p95 antes → depois | Calls antes → depois | Triângulos antes → depois | Carga antes → depois |
| --- | --- | --- | --- | --- | --- | --- |
| Equilibrado, sombra 1024 | 60 → 60 | 16,67 → 16,67 ms | 16,70 → 16,70 ms | 284 → 253 | 533.541 → 588.687 | 783 → 1.239 ms |
| Leve, sem sombra | 60 → 60 | 16,67 → 16,67 ms | 16,70 → 16,80 ms | 164 → 148 | 399.677 → 427.258 | 846 → 1.296 ms |
| Alto, sombra 2048 | 60 → 60 | 16,67 → 16,67 ms | 16,70 → 16,80 ms | 284 → 252 | 533.541 → 588.703 | 782 → 1.332 ms |
| Leve, só ambiente | 60 → 60 | 16,67 → 16,67 ms | 16,70 → 16,70 ms | 164 → 148 | 399.677 → 427.258 | 745 → 1.376 ms |

Heap aproximado nos perfis desktop: **68,0 → 72,2 MB**. Equilibrado: calls
−10,9%, triângulos +10,3% (inclui sombra), carga +456 ms. Sem sombra: menos 16
calls e mais 27.581 triângulos, pois 17 meshes/416 triângulos do original dão
lugar a um SkinnedMesh/27.997 triângulos. Isso não mede o custo de skinning/shader
isoladamente. A meta foi preservada no ensaio, sem provar margem de GPU disponível.

[Rodada exploratória](issue-27/exploratory-performance.json) também mediu 60 FPS,
carga de 1,24–1,36 s e heap aproximado 81,4 MB. Diferenças pequenas de culling,
cache e GC afetam contagens/carga/heap; não se trata de memória retida após GC.
Viewport móvel usa a mesma GPU desktop: [amostra bruta](issue-27/mobile-performance.json).
390×844 DPR1, perfil leve: 54,4 FPS, frame médio 18,37 ms, p95 16,8 ms,
72 calls, 422.370 triângulos, carga 1.382 ms e heap aproximado 68 MB. É uma
janela breve de estabilização, não homologação de celular. A comparação rAF MapLibre/Three manteve mediana
16,7 ms e p95 próximo de 16,7–16,8 ms, com cargas/cenas diferentes, sem concluir
throughput GPU equivalente.

FPS/frame time são cadência rAF, não tempo puro de GPU. A cadência de 60 Hz não
revela margem de desempenho. Carga mede início da sessão até primeiro render,
inclui mundo/asset/decode/shader, possivelmente com cache aquecido. Heap depende
de Chromium/GC e não é memória retida nem VRAM. Sem medir energia ou aparelho móvel.

Novo GLB: **1.789.516 bytes**, **27.997 triângulos**, um SkinnedMesh, 55 juntas
de skinning medidas (a página descreve 56 incluindo estrutura do rig). Corrida e
calibração: **79.076 bytes**. Basis JS/WASM locais: **57.529 + 527.333 bytes**.
Somados: **2.453.454 bytes**, contra 54.808 do original; não inclui bundle ou dados
geográficos. Os dois JSON geográficos continuam 199.381 bytes combinados.
Texturas já estão no GLB; não se deve somá-las novamente. Arquivos de proveniência
e licenças não são carregados automaticamente. O fallback só baixa o GLB original
quando selecionado/necessário. Não há CDN ou conta no fluxo.

Build continua avisando sobre chunks >500 kB. Three/MapLibre permanecem separados
por rotas lazy. O build também emite os defaults internos do decoder, além da
cópia pública usada; a aplicação pede somente `/vendor/basis/`. Isso aumenta o
diretório de distribuição, não duplica o download de decode no ensaio.

## Limitações

- Altura é referência na pose base; flexão/respiração mudam a altura aparente.
  O trajeto e velocidades continuam da simulação, sem root motion duplicado.
- Corrida é autoria procedural offline original, não mocap. Apoio é calibrado
  para plano, sem foot IK de terreno/sola travada, giros específicos ou frenagem.
  Paradas, inversões e rampas ainda podem apresentar deslizamento residual.
- O giro visual suave pode atrasar brevemente em relação ao movimento durante
  uma inversão brusca; não alteramos física ou velocidades para ocultar isso.
- Payload, memória e carga crescem com texturas, skinning e decode. Redução de
  draw calls não prova redução de custo de GPU. Não se garante 60 FPS em todos
  dispositivos; a dívida de geometria/heap do cenário #25 continua registrada.
- Nenhum mapa expandido, missão, economia, veículos, multiplayer, backend, clima,
  KM One ou personalização. O original e a prova MapLibre permanecem.

[Licenças por componente, alternativas e arquitetura](../graphics-lab/character-27.md).
