# Issue #6 — câmera de acompanhamento e HUD

Validação automatizada em 11/12/2026, Windows, Node 24.15.0/npm 11.12.1,
Chromium via Playwright 1.66.0. Homologação manual desta issue ainda pendente.
PR #21 foi integrado por squash após confirmar CI/aceite; a #5 está fechada em Done.
Esta entrega implementa exclusivamente a #6.

## Homologação local

```sh
git fetch origin
git switch feat/6-follow-camera-hud
npm ci
npm run check
npx playwright install chromium
npm run test:e2e
npm run dev -- --port 5173 --strictPort
```

Abra http://127.0.0.1:5173. O servidor usa somente loopback. Se já estiver
executando, abra a URL; não é necessário iniciar outro processo.

1. Confira navegação 2D, zoom, rotação, atribuição e recuperação de carregamento.
2. Abra **Visão 2D / 3D**, aguarde o modelo e clique em **Controlar personagem**.
   A câmera aproxima suavemente, inclina e posiciona os pés na região central inferior.
3. Caminhe com WASD/setas e mude de direção. Observe acompanhamento contínuo,
   orientação, ritmo de 1,5 m/s e retorno a 0 ao soltar as teclas. Não deve haver
   os antigos saltos de recentralização. Idle mantém a pose de descanso.
4. Clique em **Câmera livre** e caminhe novamente: a câmera fica livre e WASD/setas
   continuam no personagem. **Acompanhar** retoma suavemente e devolve foco ao canvas.
5. Arraste, gire ou use zoom: a interação nativa libera o acompanhamento. Confira
   bússola, +/−, configurações de inclinação e retorno ao acompanhamento.
6. No HUD, confira **Nenhuma missão ativa**, orientação e minimapa norte para cima
   com vias locais, personagem e área tracejada. Não há cadastro/execução de missões.
7. Em **Configurações · Visão 2D / 3D**, desligue **Minimapa simplificado**. HUD/câmera
   continuam disponíveis. Religue: nenhum segundo mapa/canvas deve aparecer.
8. Caminhe até uma borda (cerca de 20–30 s do centro, dependendo de direção/carga).
   O aviso explica que o recorte do protótipo será revisto e não é uma barreira física
   nem regra definitiva. Solte e caminhe na direção oposta para retornar.
9. Ative relevo, aguarde dados sob os pés e caminhe. Confira base plana ao desligar,
   edifícios e retorno ao **Mapa 2D**, que encerra o controle sem recriar o mapa.
10. Alterne janela/aba durante caminhada. O personagem para; foco não retoma teclas
    antigas. Esc ou **Sair do controle** devolve as setas à navegação do mapa.
11. Confira viewport móvel/paisagem, painel expansível, controles e créditos legíveis.
    Movimento ainda requer teclado físico/externo; não há joystick touch nesta etapa.

## Fluxo e arquitetura

Entrada do canvas → simulação métrica → estado do personagem → camada Three.js
e alvo da câmera. A câmera interpola o estado MapLibre e publica sua visualização
ao React em até 10 Hz. HUD recebe movimento/orientação; minimapa reutiliza vias
da fonte vetorial já carregada. Nenhum backend, API própria ou serviço foi adicionado.

- `character/followCamera.ts`: interpolação exponencial com resposta de 0,18 s,
  delta limitado a 50 ms e posição em Mercator. A câmera aplica pequenos passos,
  não recentralizações por zona. Zoom alvo 21,2, pitch 55° limitado pelo perfil
  (50° no móvel), pés perto de 62% da altura por padding progressivo.
- Bearing não acompanha automaticamente o heading: evita realimentação com
  entrada relativa à câmera. O personagem pode caminhar em qualquer direção.
- Livre/acompanhamento preservam uma única instância. Gestos nativos de pan,
  rotação, zoom e inclinação com evento do usuário liberam a câmera; slider também.
  Livre mantém enquadramento/perspectiva corrente, sem mover o alvo automaticamente.
  Ao sair do controle, o padding original é restaurado em transição curta.
  O preset 2D também solicita padding zero para não interromper essa restauração.
- Câmera agenda quadros apenas enquanto converge ou recebe novo alvo. Ao estabilizar
  cancela RAF; blur/aba oculta pausam. Desmontagem remove listeners/RAF e restaura
  padding. Uma transição finita depois da parada é intencional, sem loop eterno de idle.
- A simulação deixa de reposicionar a câmera. Movimento, limites, delta, animações,
  altitude sob o personagem, compartilhamento WebGL e descarte existentes são preservados.
- `hud/GameHud.tsx`: composição sem efeitos de renderização ou estado de missões.
  Orientação cardinal/ângulo, ritmo nominal da simulação (0 ou 1,5 m/s), espaço de
  missões vazio e controles acessíveis. Em jogo, cabeçalho/painéis técnicos são reduzidos;
  configurações, navegação nativa e créditos ficam acessíveis.
- `hud/minimap.ts`: SVG de 120 m norte para cima, com marcador e retângulo temporário.
  Consulta `city/transportation` já carregada, sem fetch próprio, MapLibre adicional,
  canvas ou contexto WebGL. Atualiza por eventos da fonte, no máximo uma vez por
  segundo, apenas durante controle e com minimapa habilitado. Sem polling em idle.
- Orçamentos por atualização: 80 caminhos, 1.600 pontos desenhados e 4.000 segmentos
  examinados; deduplicação de caminhos. Se não há dados locais, mostra **vias sem dados**,
  preservando marcador/área. Desligar remove consultas, timer e listeners do minimapa.
- O aviso de borda chama o recorte de temporário e orienta retorno, inclusive com
  minimapa desligado. Não expande/transforma o limite em mecânica definitiva nem
  confunde esse retângulo com colisões de edifícios. O aceite da #5 não o tornou regra final.

Referências primárias: [MapLibre Map](https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/),
[padding e ponto de fuga](https://maplibre.org/maplibre-gl-js/docs/examples/offset-the-vanishing-point-using-padding/)
e [coordenadas métricas](https://maplibre.org/maplibre-gl-js/docs/API/classes/MercatorCoordinate/).

## Verificações e critérios

`npm run check`: lint sem avisos, TypeScript estrito, **71 testes em 11 arquivos**,
verificação byte a byte do GLB original e build aprovados. Sem alteração de
dependências/lockfile; `npm ci` não foi necessário para esta mudança.

Testes novos verificam convergência, ausência de overshoot, equivalência entre
30/120 Hz, delta/suspensão, enquadramento, limite de pitch, livre/retomada/gestos,
resize, blur/aba oculta, cleanup, ausência de RAF estável, retorno de padding,
falha do modelo durante controle/retry, minimapa métrico/norte/limites/fallback,
orçamentos e listeners, HUD vazio e aviso provisório. Testes de StrictMode,
geometrias/texturas, animação e conversão geográfica continuam passando.

O dev server foi exercitado em Chromium com React StrictMode: movimento, livre,
retomada, missão vazia, um canvas/um minimapa, sem erro de página. Após concluir a
transição, o centro permaneceu estável e as tarefas da página somaram 0,000411 s
em 1,2 s parado (amostra desktop sem throttling). Evidência em
[development-smoke.json](issue-6/development-smoke.json).

Playwright: **14 cenários aprovados** no Chromium com WebGL e dados reais.
Incluem a regressão 2D/3D/relevo/falhas/GLB, movimento e animações, câmera suave,
livre/retomada/gestos/zoom, HUD móvel e paisagem, resize, atribuição, custo com
minimapa ligado/desligado e caminhada real até a borda e retorno ao interior.

| Critério da issue | Evidência |
| --- | --- |
| Acompanha sem saltos excessivos | Teste de amortecimento e série geográfica de caminhada real |
| Alterna visão livre/acompanhamento | Playwright mantém WASD, testa pan/zoom e retomada |
| HUD responsivo e legível | Desktop, 390×844 móvel, 844×390 paisagem e resize para 390×640 |
| Visual original | Noite Atlântica, SVG/CSS local, sem logos/assets/interface de GTA |

## Suavidade e custo gráfico

[Medição bruta de câmera](issue-6/camera-smoothness.json): na execução completa,
59 amostras de centro geográfico publicado até 10 Hz durante caminhada e mudança
de direção, maior passo **0,2081 m**, atraso máximo em relação ao personagem
**0,3055 m**. Limiares de regressão: passo menor que 0,7 m e atraso menor que 1,2 m,
após a transição inicial. A série mede centro geográfico, não deslocamento de pixels
a cada frame; testes unitários também cobrem o integrador. Não é uma garantia de
suavidade em todo hardware ou todos os dados de terreno.

[Comparação móvel](issue-6/hud-performance.json): viewport 390×844, DPR solicitado 3,
canvas limitado pelo perfil, CPU 4×. Na execução completa, minimapa ligado/desligado
teve mediana rAF de **33,3 ms** e p95 de **50 ms**, com **um canvas**, 80 caminhos SVG
e heap total da página de aproximadamente 28,8 MB. É comparação sequencial curta:
rede, cache, JIT e carga do desktop variam; não prova custo zero do minimapa.
O JSON registra a amostra mais recente do cenário, incluindo nova execução após
ajuste da mensagem de limite com o minimapa desligado.
Nessa repetição final: medianas **50,1/50,0 ms** (ligado/desligado), p95
**83,3/66,8 ms**, 80 caminhos, um canvas e heap de **22.532.140 bytes**. A variação
reforça a necessidade de avaliar hardware real; desligar o minimapa remove seu
custo de DOM/consulta, e o ganho percebido depende da carga do mapa e do aparelho.

Não há nova dependência, renderer, contexto gráfico ou requisição cartográfica
do minimapa. O custo extra é consulta limitada da fonte, conversão de geometria,
DOM/SVG e reconciliação do HUD. Métricas rAF são da página; não FPS de GPU,
bateria ou memória de vídeo. Celular físico permanece pendente.

Build: entrada **1.334,65 kB** (377,13 kB gzip), Three.js/camada lazy **618,49 kB**
(154,87 kB gzip), worker **524,26 kB**. O aviso de chunks acima de 500 kB permanece
visível. Aumento da entrada em torno de 7,3 kB minificado em relação à #5.

## Capturas e gravação reais

- [Acompanhamento no desktop](issue-6/hud-follow-desktop.png)
- [HUD com relevo](issue-6/hud-terrain.png)
- [HUD móvel](issue-6/hud-mobile.png)
- [Paisagem](issue-6/hud-landscape.png)
- [Borda temporária](issue-6/hud-temporary-boundary.png)
- [Experiência em vídeo](issue-6/hud-experience.webm)

Capturas do Chromium real, sem composição/geração de imagens. Vídeo WebM de
aproximadamente 16 s, recortado da gravação Playwright com ffmpeg local, sem
alterar a cena. Não são evidências de homologação manual.

Limitações: câmera de mapa inclinada, sem colisão/oclusão resolvida ou fidelidade
de terceira pessoa de jogo AAA; possível ocultação por geometrias reais. DEM é
aproximado e depende da rede. Minimapa simplifica/recorta vias carregadas, não
mostra relevo/edifícios nem roteamento. Movimento móvel exige teclado. Recorte de
exploração permanece provisório. Sem sistema de missões, veículos, colisões
completas, backend, multiplayer, deploy ou contratação de serviços.
