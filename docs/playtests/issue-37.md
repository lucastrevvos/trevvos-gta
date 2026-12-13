# G7.1 — bicicleta jogável (#37)

Base: `4e1a37a`, squash do PR #35, CI aprovada. Playtest #011 aceito com
ressalvas (15/15, nota 6/10). #34 Done; #29 e #36 Backlog. O Mercado encoberto
pelo terreno não foi investigado/corrigido. Geografia, fachadas e clipes não mudam.

## Homologar

```powershell
git fetch origin
git switch feat/37-playable-bicycle
npm ci
npm run check
npm run dev
```

Abra <http://127.0.0.1:5173/graphics-lab> (ou a porta do Vite). A bicicleta fica
próxima do início da Praça XV; modelo turquesa com selim marrom, orientado a noroeste.
Pare a até 2,4 m e pressione **E**. W/↑ pedala, S/↓ freia, A/D/←/→ dirige.
Shift não aumenta a velocidade à frente. **Shift+S/↓** permite recuar lentamente
(até 0,8 m/s) para sair de contatos frontais; solte Shift e freie antes de manobrar.
Arraste o mouse para inspecionar;
ao voltar a dirigir, a câmera retoma suavemente o acompanhamento. Roda ajusta distância.

E em movimento solicita frenagem e desmontagem. Com velocidade ≤0,2 m/s, procura
apoio lateral a 1,5 m, sem atravessar obstáculos, desníveis altos ou regiões ausentes.
Se os dois lados estiverem bloqueados, continua montado e informa o motivo.
Bicicleta permanece no lugar; pedestre recupera caminhada/corrida de 1,5/4,5 m/s.
Blur/Esc interrompem impulso com segurança; E repetido pelo teclado não alterna modos.
Há botão equivalente em **Laboratório e fontes**. `/` preserva MapLibre e
`?streaming=off` a referência estática, também com a modalidade disponível.

## Decisões e limites

- `mobility.ts`: modo foot/bicycle, proximidade, transições e estacionamento.
  `bicycle.ts`: cinemática dedicada. Entrada, pose e render ficam separados em
  `input.ts`, `cyclingPose.ts` e `bicycleVisual.ts`; não há framework de veículos.
- Passo 120 Hz, max delta 250 ms; velocidade máx. configurável **6 m/s / 21,6 km/h**,
  aceleração 1,8 m/s², freio 4,5 m/s², desaceleração livre 0,55 m/s².
  Recuo assistido máximo de 0,8 m/s; não simula equilíbrio/pés no solo.
  Wheelbase 1,16 m, direção máxima ~40° em baixa velocidade / ~18° no limite,
  taxa angular limitada a 1,4 rad/s. Manobre em espaço aberto; não gira parada.
- Sweep circular conservador de raio **1,05 m**, contendo quadro/rodas/guidão;
  também é usado contra guardas de regiões ausentes. É mais largo lateralmente
  que uma bicicleta real: evita atravessamentos, mas exige mais espaço em passagens
  estreitas. Física estática 2,5D, sem suspensão/dinâmica completa ou Rapier.
- Inclinação máxima 25°, degrau até 20 cm, gravidade 9,81 m/s². Apoio consulta
  centro e rodas dianteira/traseira no DEM/pavimento existente. Não altera relevo.
  Alturas/dados grosseiros e o bug visual do Mercado permanecem limitações conhecidas.
- Modelo procedural **original MIT**, fonte em `bicycleVisual.ts`: quadro, pneus,
  aros/raios, garfo, guidão, selim e pedais, batches por material. Nenhum asset comprado
  ou pack externo. Rig/tevy CC0 preservado; pose usa solução analítica simples de
  dois segmentos para braços/pernas, sem editar GLB ou clipes de pedestre. Fallback
  original continua disponível com pose simplificada. Rodas/pedal consomem distância real;
  guidão/lean acompanham direção/velocidade. Não é animação final de ciclismo.
- Uma bicicleta pertence à sessão, não ao lease regional: descarregar/recarregar
  cenário não a recria nem perde sua posição. Geometrias/materiais são descartados
  com a sessão; colisor estacionado só entra nas consultas que intersectam seu bbox.
- Prefetch conserva a política do pedestre e amplia o horizonte de previsão de
  4 para até 6 s acima de 4,5 m/s, usando velocidade/direção efetivas. Limites
  continuam 6 regiões/64 MiB estimados, 2 fetches/1 construção; nenhuma área nova.
  Se dados atrasarem, o envelope inteiro é bloqueado; não retirar suporte sob o ciclista.

## Verificação reproduzível

TDD começou pelas transições, aceleração/frenagem/curvas e envelope; foram
acrescentados testes de 10/60/144 Hz, rampas/degraus, blur, estacionamento,
montagem/desmontagem bloqueada, geometria/limite do modelo e restauração do rig.
Os testes de física/indexação/streaming anteriores seguem cobrindo varreduras e halos.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:TEMP/trevvos-gta-playwright"
$env:TREVVOS_BIKE_ORIGIN = 'http://127.0.0.1:5173'
npx playwright test e2e/bicycle.spec.ts
```

O teste usa teclado real, sem presets, teleporte ou relógio artificial. No Vite,
reutiliza o probe observacional da #34 (CPU render/GPU válida/long tasks); em
produção coleta HUD. Frames do HUD são rAF; `renderIntervals` mede inícios de
submissão e inclui jitter anterior ao render. Não somar CPU+GPU para inferir FPS.
Compare com [baseline #34](issue-34.md), no mesmo desktop Ryzen 7 5700U/Radeon,
Chromium/D3D11, 1280×800 DPR1/balanced. Não executar testes pesados/captura e
benchmark simultaneamente. Não há garantia de 60 FPS nem teste de celular físico.
RAM disponível ao sistema: 31,4 GiB; 16 processadores lógicos; driver Radeon
30.0.13014.8; Chromium 160.0.8195.19. Vídeo do Playwright: 960×600, viewport real
1280×800. O HUD de física é uma janela móvel de 120 frames, não custo de render.

## Desempenho comparável a pé

Replay Figueira/colisão, balanced, 120 frames de aquecimento + 480 de medição,
mesma câmera/posição e backend, sem captura/testes simultâneos. Baseline é o
[registro homologado da #34](issue-34/after/release-3-world.json), não uma nova
medição retrospectiva. [Resultado desta branch](issue-37/foot-world.json).

| Métrica | #34 | #37 a pé |
|---|---:|---:|
| FPS / frame médio / p95 (rAF) | 60 / 16,67 / 16,80 ms | 60 / 16,67 / 16,80 ms |
| CPU física média / p95 | 0,085 / 0,200 ms | 0,082 / 0,200 ms |
| CPU render média / p95 | 5,566 / 8,700 ms | 4,265 / 6,300 ms |
| GPU válida média / p95 | 7,403 / 14,410 ms | 6,467 / 12,662 ms |
| Calls / triângulos | 442 / 413.563 | 453 / 416.159 |
| Geometrias / texturas | 393 / 15 | 404 / 15 |
| Heap aproximado | 131 MB | 131 MB |
| Carga inicial | 3.118 ms | 2.776 ms |
| Regiões / recursos estimados | 5 / 38,7 MiB | 5 / 38,7 MiB |

Custo geométrico mensurável: +11 calls e +2.596 triângulos visíveis neste replay
(+2,5% / +0,63%). Candidatos de colisão/superfície permanecem 1,658/9,235 por
frame. A queda de tempo CPU/GPU em uma rodada não comprova otimização: frequência,
caches e ruído do desktop variam. Nenhuma dependência/asset externo foi adicionado;
GLBs/fontes geográficas mantêm hashes. A bicicleta é gerada localmente, sem download
próprio. Heap não mede VRAM e os limites estimados não equivalem ao heap total.

## Percurso de bicicleta e custos observados

[Dados brutos](issue-37/bicycle-report.json): teclado nativo, uma navegação,
zero erros JS, **862,15 m** incluindo o breve trecho a pé; sem teleporte/reload.
Praça XV → Largo → Mercado → Praça XV, com desmontagem/remontagem no Mercado e
estacionamento no retorno. Cerca de seis minutos; o piloto desacelera nas curvas.

| Segmento | CPU render média / p95 | GPU válida média / p95 | Intervalo entre renders médio / p95 | Long tasks ≥50 ms / maior |
|---|---:|---:|---:|---:|
| Preparação a pé | 11,275 / 11,600 ms | 13,053 / 28,779 ms | 22,798 / 46,500 ms | 14 / 1.280 ms |
| Ida ao Mercado | 5,249 / 9,600 ms | 8,790 / 19,067 ms | 17,042 / 24,800 ms | 14 / 88 ms |
| Retorno à Praça | 6,166 / 11,500 ms | 9,428 / 19,136 ms | 16,990 / 23,500 ms | 8 / 209 ms |

- Cadência média aproximada em movimento: 58,7–58,9 submissões/s; HUD marcava
  60 FPS nos destinos. Não são 60 FPS constantes: maior intervalo no retorno
  **234,8 ms**, CPU render máximo 202,4 ms. A preparação inclui compilação/upload,
  com um render de 1.225,8 ms; não foi cortada das métricas. Carga inicial: 3.026 ms.
- Física nos checkpoints após frenagem (janela móvel): **0,147/0,160 ms média**,
  p95 0,300 ms na ida/volta; não é média de toda a viagem nem inclui IK/câmera.
- Pico amostrado por segundo: **554 calls / 557.666 triângulos**, 6 regiões,
  **44.278.888 bytes / 42,23 MiB** estimados; heap quantizado 123 MB. Nove
  descarregamentos no retorno, cinco na chegada; dois fetches/uma construção
  continuam limitados. Não afirmar ausência de vazamento por esse heap grosseiro.
- No retorno a pé da #34, CPU render foi 6,023/9,600 ms e GPU 8,366/16,051 ms.
  Nesta bicicleta, a GPU média/p95 ficou **12,7%/19,2% maior** nesse segmento,
  e CPU média +2,4%. Velocidade, trajeto fino e câmera diferem; isto registra custo
  observado, não isola causalidade nem contradiz o replay controlado acima.
- CPU render média do retorno ainda excede o orçamento anterior de 6 ms em
  **2,8%**; GPU média/p95 abaixo de 12/24 ms, calls/triângulos abaixo de 650/650 mil.
  Nenhuma área foi ampliada. Hitches de streaming persistem (baseline: até 219 ms
  no retorno e 1.277 ms na preparação). O prefetch de até 6 s antecipa suporte;
  não elimina geração/upload síncronos. A viagem foi concluída sem entrada insegura.
- Assets de runtime: humano 1.789.516 bytes, original 54.808 bytes e configuração
  de locomoção 79.076 bytes, sem alteração. Bicicleta não adiciona GLB/texturas:
  geometria procedural, 11 geometrias/4 materiais compartilhados, descarte da sessão.

## Evidências e limitações

[Início a pé](issue-37/foot.png), [bicicleta no Mercado](issue-37/mercado.png),
[estacionada no retorno](issue-37/parked.png),
[fronteira sem suporte bloqueada](issue-37/bike-safe-border.png).
[Vídeo contínuo do percurso, acelerado 4×](issue-37/bicycle-round-trip-4x.webm).
A aceleração é somente na apresentação do vídeo; teste, controles, relógio e
métricas foram executados em tempo real. O original sem cortes/sem aceleração
fica em `test-results/issue-37-final/bicycle-bicycle-proximity--ce287--blur-and-bounded-streaming/video.webm`.

Pose/contato são MVP cinemático, sem equilíbrio, suspensão, tombos ou animação
específica de empurrar a bicicleta. Recuo é assistência de manobra, não simulação
biomecânica. Envelope lateral largo exige espaço; câmera/velocidade podem ser
inspecionadas localmente. DEM grosseiro, Mercado parcialmente encoberto (#36),
rosto/caminhada (#29) e hitches permanecem conhecidos. Não há teste em telefone
físico, promessa de 60 FPS ou expansão do catálogo.

## Verificações da entrega

`npm run check`: lint e typecheck sem erros, **161 testes / 27 arquivos**, GLB
original (1,75 m), humano/clipes e regiões reproduzíveis por SHA-256, build aprovado.
Dados regionais: 12 regiões, 1.650 features, 2.551.223 bytes de payload, inalterados.
O aviso de bundle maior que 500 kB permanece; não houve contratação/dependência nova.

Em outro terminal, com Vite em 5173 e Chromium instalado:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:TEMP/trevvos-gta-playwright"
$env:TREVVOS_BIKE_ORIGIN = 'http://127.0.0.1:5173'
npm run test:e2e -- --trace off
```

Trace desativado para reduzir o custo das capturas longas; vídeo, screenshots,
erros e métricas foram preservados. Regras de mobilidade, recuo e sentido de
rotação tiveram falhas RED antes da correção GREEN.

Playwright final: **32/32 aprovados (25,3 min)**, incluindo regressão MapLibre,
perfil móvel emulado, pedestre, animações/LOD/recursos, dois ciclos completos de
streaming e falha/retry, além dos três casos de bicicleta. CI é acompanhada no
PR, sem merge automático; homologação do Product Owner permanece necessária.
