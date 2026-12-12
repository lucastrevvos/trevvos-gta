# Homologação G6 — Centro Histórico com streaming (#34)

Baseline homologado: `7a056877b26cab8e175abde592a8b433e51c076c`, squash do PR #33
com CI aprovada e Playtest #010 aceito (13/13, nota geral 7/10). #32 está Done;
#29 permanece Backlog. Este PR não tem autorização de merge nem aceite do PO.

## Executar localmente

```powershell
git fetch origin
git switch feat/34-geographic-streaming
npm ci
npm run check
npm run dev
```

Abra <http://127.0.0.1:5173/graphics-lab> ou a porta impressa pelo Vite.
Node 24.15+/npm 11; Python 3 somente para a reprodução/verificação offline dos
dados. Não precisa de credenciais, backend, serviços pagos ou download OSM em gameplay.
`/` preserva a prova MapLibre; `?streaming=off` preserva o snapshot estático anterior.

1. Clique em **Explorar cenário**. WASD/setas caminham, Shift corre, mouse arrastado
   orbita, roda ajusta distância e Esc para. Blur limpa impulso.
2. Parta da Praça XV, siga pelo caminho oeste até Felipe Schmidt e pelo Largo
   da Alfândega. Contorne o edifício pelo lado do Largo, rumo ao Mercado Público.
   A rota de teste é reproduzível em `e2e/streaming-driver.ts` e usa vias/áreas
   públicas mapeadas; não requer presets, reload ou teletransporte.
3. Inspecione Alfândega/Mercado: posição/footprint são OSM; arcadas, cornijas,
   pavilhões, alturas sem tags e materiais são interpretações originais, sem
   promessa de interiores ou precisão arquitetônica.
4. Continue até o lado oeste do Mercado e volte caminhando/correndo à Praça XV.
   Confira câmera, solo, colisões, minimapa e animações ao cruzar regiões.
5. Abra **Laboratório e fontes**: residentes/pico ficam até 6, há pendências durante
   construção, e o contador de descarregamentos cresce. O catálogo tem 12 regiões;
   a página não mantém todas residentes nem baixa um arquivo único do mundo.
6. Repita a ida/volta. Após aquecimento, observe recursos/regiões estabilizarem.
   Não confundir heap arredondado pelo navegador com medição exata de VRAM/leaks.
7. Para testar falha, bloqueie `regions/-1_0.json` no navegador antes de carregar
   a página. A fronteira permanece fechada; ao desbloquear, use **Tentar regiões
   novamente**. O personagem continua de onde parou, sem atravessar suporte ausente.
   Playwright cobre esse fluxo automaticamente com HTTP 503 e recuperação.
8. Compare os perfis Leve/Equilibrado/Alto, luz solar e avatar original/fallback.
   **Referência** mantém streaming com consultas exaustivas/detalhes completos por
   região; a comparação estática antiga exige `?streaming=off`.
9. Confira a borda temporária do experimento/HUD, atribuições e retorno ao MapLibre.
   A limitação do recorte não é regra definitiva do jogo.

[Arquitetura, contratos, pipeline, projeção, fontes e licenças](../graphics-lab/streaming-34.md).

## Método de desempenho

Ryzen 7 5700U / Radeon integrada, driver 30.0.13014.8, Windows 11 Home,
Chromium 160.0.8195.19, ANGLE D3D11 `0x0000164C`, 1280×800 DPR1, balanced/sol,
sem throttle, cache de OS/navegador retido. Não é teste de download frio nem de
celular físico. CPU de submissão, CPU da física, rAF e GPU elapsed são medidas
distintas. GPU usa queries assíncronas `EXT_disjoint_timer_query_webgl2`; amostras
disjoint são descartadas. Tempos do driver variam por agendamento/temperatura.

Antes de aumentar a área, três amostras do replay antigo foram intercaladas com
modo exaustivo na worktree imutável do baseline. Os manifests registram commit,
hashes de código/assets e poses. A investigação incluiu sombras e ablação de fade
(apenas resposta Vite em memória, sem alterar o produto). O orçamento foi
versionado no commit `e5aebcf` antes da implementação do mundo expandido.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:TEMP/trevvos-gta-playwright"
$env:TREVVOS_BENCH_ONLY = 'collision'
$env:TREVVOS_BENCH_OUTPUT = 'docs/playtests/issue-34/repetition'
$env:TREVVOS_BENCH_STREAMING = 'on' # 'off' para snapshot estático
node scripts/benchmark-world.mjs http://127.0.0.1:5173 repetition on
# Gravação natural + GPU/CPU/long tasks, sem controlar o relógio/simulação:
node scripts/capture-streaming.mjs http://127.0.0.1:5173
# Testes no build de produção, com servidor preview próprio:
npm run test:e2e
```

Não executar benchmark, captura e testes pesados simultaneamente. O replay fixa
120 ticks de aquecimento e 480 de colisão a 1/60 s; física interna permanece
120 Hz. A gravação natural usa tempo real, teclado/mouse nativos, HUD somente
leitura e uma navegação principal. Instrumentação observacional tem overhead;
o vídeo também compete por CPU. Não somar CPU+GPU para inferir FPS.

## Evidências

| Replay de colisão | GPU média / p95 ms | CPU render média / p95 ms | Calls / triângulos |
| --- | --- | --- | --- |
| Homologado, 3 amostras | 5,667–8,282 / 9,623–15,704 | 4,491–5,586 / 6,900–8,100 | 380 / 302.971 |
| Estático preservado | 6,986 / 12,317 | 5,375 / 8,500 | 380 / 302.971 |
| Regional final 1 | 9,068 / 19,443 | 6,244 / 10,500 | 442 / 413.563 |
| Regional final 2 | 8,017 / 16,100 | 6,279 / 10,000 | 442 / 413.563 |
| Regional final 3 (após correções de recuperação/descarte) | 7,403 / 14,410 | 5,566 / 8,700 | 442 / 413.563 |

A posição e quaternion de câmera do estático são exatamente iguais ao baseline
nos manifests. A regressão de GPU da #32 não foi isolada consistentemente:
exaustivo deu 7,508–7,813 ms médios, e ablação de fades 7,950 ms, dentro da grande
variabilidade. Sombras custam 100 calls/114.945 triângulos no replay comparado
com low; não foram removidas no perfil balanced para esconder custo.

O cenário regional representa mais mundo: **não é otimização de GPU sobre uma
cena idêntica**. A CPU render média final excede o orçamento de 6 ms em até 4,7%;
isso fica como limitação e impede extrapolar a área nesta entrega. GPU média/p95
ficam abaixo de 12/24 ms, física de 1/2 ms e calls/triângulos de 650/650 mil.
Física no replay final: 0,102 ms média / 0,200 p95; candidatos por frame
1,66 colisão / 9,24 superfície. Carga inicial 3,40–3,61 s; 393 geometrias e
15 texturas efetivamente submetidas no contador WebGL, heap quantizado 131–139 MB.

Na gravação natural, 899,16 m em aproximadamente 4 min, uma navegação principal,
zero erros JS: 5 regiões iniciais, até 6 residentes e 10 descartes na ida/volta.
Recursos estimados máximos 44.278.888 bytes (~42,23 MiB), 916 geometrias e
16 texturas no pico observado; 607 calls e 615.196 triângulos máximos no trace
amostrado a cada segundo. Esses picos amostrados não são um limite universal.
Heap retornou o mesmo valor arredondado de 109 MB durante a sessão, uma observação
grosseira que não comprova estabilidade fina da memória nem VRAM.

| Segmento natural (inclui câmera/input/vídeo) | CPU render média / p95 ms | GPU média / p95 ms | Maior long task |
| --- | --- | --- | --- |
| Preparação/aquecimento | 10,787 / 10,000 | 12,059 / 27,769 | 1.277 ms |
| Praça → Alfândega | 5,612 / 9,100 | 7,640 / 15,690 | nenhuma ≥50 ms |
| Alfândega → Mercado | 4,638 / 7,200 | 7,395 / 16,186 | 51 ms |
| Mercado → Praça | 6,023 / 9,600 | 8,366 / 16,051 | 219 ms |

O primeiro render/upload/compilação bloqueou até 1.219 ms durante preparação,
incluídos nos 3,05 s de carga inicial. Na volta ocorreram sete long tasks, com
máximo de 219 ms; o maior intervalo entre submissões chegou a 239 ms. Há hitches
de geração/upload/compilação, mesmo com prefetch e médias próximas da meta.
O p95 do rAF exposto no HUD foi 16,7–16,8 ms nos marcos; o campo `frame` do probe
mede intervalos entre **inícios de `render()`**, incluindo jitter do trabalho
anterior à submissão (p95 25,4–28,8 ms na caminhada), e não é o mesmo contador.
Não usar o FPS de um instante para esconder esses eventos. `compileAsync`,
geometria pré-processada/workers e reserva de programas merecem investigação
antes de outra expansão; esta entrega não promete eliminar compilação inicial.

Os JSONs em [baseline](issue-34/baseline/) e [after](issue-34/after/) conservam
amostras intermediárias e finais, incluindo resultados desfavoráveis/variáveis;
os nomes `release-*` identificam a versão final. O replay estático mantém as
mesmas poses/câmera e a cena antiga; o replay regional inclui mais geografia e
um DEM reamostrado. Não apresentar diferença de pose como comparação pixel a pixel.

| Baseline estático homologado | Referência estática preservada |
| --- | --- |
| ![Antes](issue-34/baseline/baseline-1-figueira-balanced-walk-collision.png) | ![Depois estático](issue-34/after/static-final-figueira-balanced-walk-collision.png) |

| Largo / Alfândega | Mercado Público |
| --- | --- |
| ![Alfândega](issue-34/final-alfandega.png) | ![Mercado](issue-34/final-mercado.png) |

[Vídeo contínuo final de ida e volta](issue-34/continuous-route.webm) ·
[estados/recursos/requisições dos dois ciclos finais](issue-34/streaming-cycles.json) ·
[execução instrumentada separada: CPU/GPU, eventos e long tasks](issue-34/continuous-route.json).

O vídeo final é o trecho inicial contínuo de 255 s da sessão de produção do
Playwright: ida/volta completa, sem cortes internos ou teletransporte, VP9/CRF36,
960×600. O JSON separado registra as duas voltas completas testadas. As medições
naturais detalhadas vieram de
outra ida/volta com probe Vite; seus hashes registram aquela versão, anterior à
correção do erro inicial de vizinho e ao descarte de visuais substituídos. A
geometria normal é a mesma. Não confundir os tempos do vídeo final com os da
execução instrumentada. Capturas `final-*` também vêm da validação de produção.

## Verificações e regressões cobertas

- `npm run check`: lint sem avisos, typecheck, **149 testes / 25 arquivos**,
  GLB original reproduzível (54.808 bytes), humano/clipes verificados
  (GLB 1.789.516 bytes, corrida/locomoção 79.076 bytes), **12 pacotes regionais
  reproduzidos byte a byte** e build aprovados. Bundle Lab 181,70 kB / 66,42 kB gzip.
- Playwright: **27 cenários de regressão aprovados**, incluindo MapLibre, 2D/3D/DEM,
  avatar/fallback, animações, física 10 Hz, câmera, HUD e perfis. Os **2 cenários
  novos foram reaprovados separadamente após as correções**, no build de produção.
- Duas idas/voltas na mesma página: uma navegação, zero erros JS, 10 arquivos de
  região distintos solicitados ao longo da exploração (12 no catálogo), pico
  de 6 residentes e 20 descartes. Recursos finais **40,9 → 40,9 MiB** após cada ciclo;
  retornos à praça a menos de 30 cm da origem nessa execução. Isso é evidência
  finita de estabilização, não prova universal de ausência de vazamentos.
- HTTP 503 no vizinho `-1:0`: o núcleo inicial permanece jogável, o corpo para
  antes da borda e retry libera o trajeto sem recarga/teleporte. A primeira execução
  encontrou o erro de tratar qualquer falha vizinha como falha inicial; a condição
  agora considera somente a região inicial e seus recursos obrigatórios.
- TDD: contratos do gerenciador partiram de testes falhando antes da implementação;
  o caso de footprint externo `way/471322092` falhou antes da correção do packer.
  300 volumes varridos aleatórios comparam halos regionais à seleção exaustiva de
  footprints; bordas/slide indisponíveis são testados em 10/30/60/144 Hz. Cancelamento,
  concorrência, prioridade por velocidade, limites/retry e 20 ciclos de leases também
  são cobertos. Descarte inclui materiais de LOD invisíveis, geração parcial abortada
  e buffers/mapas privados de visuais substituídos, mantendo os mapas compartilhados.

![Fronteira indisponível segura antes do retry](issue-34/failed-border.png)

## Limitações

Esta é uma expansão mínima experimental. A GPU já tem margem estreita no replay
de colisão; não foi autorizada ampliação adicional. Não há garantia de 60 FPS,
ausência de hitches ou suporte equivalente em dispositivos móveis. Construção
incremental ainda executa cada feição/batch no thread principal, e upload/compilação
de shaders podem atrasar frames. Métricas completas incluem esses eventos.

DEM compilado grosseiro, OSM sem levantamento local e alturas sem tags estimadas;
reamostragem não acrescenta precisão. Não há interiores, tráfego ou cidade inteira.
Sem motor físico novo, backend, veículos, missões, economia, multiplayer, clima,
KM One, refinamento do rosto ou substituição dos clipes de caminhada da #29.
O aviso de chunks grandes do Vite para Three/MapLibre continua registrado; não
foi suprimido. Testes finitos de ciclos/descarte não provam ausência universal de leaks.
