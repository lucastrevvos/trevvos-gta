# Living City Lab L3 — pedestres e passos (#43)

PR #42 integrado por squash após CI aprovada, base `5b9714a`; #41 Done.
#29/#36 continuam Backlog. A distinção sonora regional da L2 não foi homologada
e permanece pendente para L5; esta entrega não a refina nem altera a geografia.

## Homologação

```sh
npm ci
npm run dev -- --port 5173 --strictPort
```

Abra <http://127.0.0.1:5173/graphics-lab?clock=paused>. Aguarde cerca de 15–20 s
para formar a população, orbite a câmera e caminhe pela praça. **Laboratório e
fontes → Vida na praça** oferece habilitação, densidade e diagnósticos. Alvos
diurnos: leve 8, equilibrado 16, alto 20; limite global 24, sujeito a suporte e
espaço livre. Não são dados demográficos reais. Noite reduz o alvo a 35%; chuva
a 40%; população próxima/visível pode permanecer acima do alvo para evitar churn.

- Observe pessoas com destinos na Praça XV/Figueira, calçadões, Largo e entorno do
  Mercado, conforme a geografia residente. Caminham, aguardam bloqueios e fazem
  pausas; destinos indisponíveis provocam espera/replanejamento. Há diferenças de
  roupas, pele/cabelo, altura (1,58–1,90 m), largura e ritmo (0,85–1,35 m/s).
- Passe a pé e de bicicleta perto delas; NPCs desviam/esperam, sem empurrar o
  jogador. E monta/desmonta; WASD/setas, Shift, câmera, HUD/minimapa continuam iguais.
  Troque noite/chuva, densidade e habilitação: jogador, bicicleta e mundo não reiniciam.
- Desabilitar faz fade de cerca de 0,8 s; ligar repovoa gradualmente. Explore até
  Alfândega/Mercado e retorne. Não há persistência de identidade entre sessões;
  NPCs distantes são retirados, sem reter regiões só para eles.
- Ative áudio. Caminhe, corra e pressione contra obstáculo. Não há impactos sem
  deslocamento. Compare [antes](issue-43/steps-before.wav) e
  [depois](issue-43/steps-after.wav): 8 s cada, primeiros 4 s caminhada, últimos
  4 s corrida, mesmo mestre 45%/locomoção 60%, sem normalização de loudness.
  Avaliação humana de timbre/conforto continua necessária.

## Decisões e limites

**Passos.** Síntese original MIT com dois estágios de filtragem passa-baixas,
envelope de 120 ms, sem componente de ruído agudo ou oscilador ressonante.
Pico de amostra 0,28 (anterior 0,78), ganho walk 0,44/run 0,50. Corrida é apenas
14% mais intensa, com cadência preservada: 0,66 m/impacto andando, 1,5 m correndo.
Nada muda em mute/volume/espacialização/pool. Os seis buffers de ambiente/bicicleta
permanecem **idênticos por hash**, inclusive estéreo. O manifesto existente foi
atualizado: nove sons, **3.559.752 bytes PCM**, sem downloads externos. Comparação
e procedência em [steps-comparison.json](issue-43/steps-comparison.json),
[manifesto](../graphics-lab/sound-assets-41.json) e
[licença](../graphics-lab/sound-LICENSE.txt). Testes de pico/energia não provam naturalidade.

**Navegação.** Grafo derivado só de features residentes, em metros no frame WGS84
existente. Inclui `footway`, `pedestrian`, `path`, excluindo acesso privado/no,
interiores e prédios. Não transforma vias de veículos em calçadas. Travessias são
as linhas pedonais já mapeadas; nenhuma travessia viária longa é inferida. Cada
linha conserva ID/origem; subdivisão em segmentos de até 6 m é computacional.
Width OSM é usada quando disponível; largura desconhecida é estimada em 2 m
(pedestrian: 5 m), com desvio lateral limitado ao espaço restante do corpo.

Áreas públicas **pavimentadas** têm grid de circulação autoral de 8 m dentro do
polígono OSM, excluindo buracos/grama/água; não alegamos trilhas levantadas nesses
pontos. Junções de até 1,2 m entre caminhos são estimadas e validadas, sem atalhos
através de edificações. Nós/arestas usam sweeps e suporte; movimento revalida ambos.
Limite de 1.800 nós num raio de 170 m do jogador, reconstruído por mudança dos
dados residentes ou deslocamento de 45 m. Preparação incremental tem fatia **suave**
de 1,2 ms; um trabalho indivisível/GC pode ultrapassá-la, e o pico é registrado.
O grafo é conservador/incompleto: alguns caminhos e destinos ficam desconectados.
Replanejamento parte apenas do último ponto conhecido ou continuidade imediata
(até 0,4 m); não inventa uma ligação atravessando asfalto/grama para alcançar
uma rota próxima quando perde sua referência.
Não há navmesh, interiores, levantamento cadastral ou expansão do mapa.

**Rotinas e convivência.** Seed 43017, IDs monotônicos na sessão, destinos públicos
nomeados e alternativas em extremidades de caminhos; evita repetir o destino
anterior. Pausas de 4–22 s, maiores à noite/menores na chuva; chuva acelera levemente
o passo. Simulação cinemática NPC a 20 Hz, decisão no máximo a 2 Hz/agente, orçamento
de dois replanejamentos por frame. Vizinhança usa células de 3 m; separação local,
varredura contínua estática e envelopes do jogador/bicicleta. Não há loop/RAF por NPC.
Jogador e bicicleta continuam com física a 120 Hz e velocidades homologadas.

NPCs cedem; não são obstáculos rígidos na física do jogador. Aproximação rápida
pode produzir **sobreposição transitória**, sem empurrar/teletransportar o jogador;
não se trata de solver completo de multidões. Eles não atravessam deliberadamente
edifícios/regiões fechadas. Se o próprio suporte desaparecer, fazem fade/retirada;
se apenas a rota/destino sumir, aguardam/replanejam. Spawn validado evita obstáculos,
entidades próximas e visão imediata quando possível; reposição limitada a um por
0,7 s. Pessoas próximas/visíveis são protegidas na redução climática; distância
excessiva ou região indisponível permite retirada. Desativar explicitamente retira todas.

**Representação e recursos.** Reuso do humanoide original articulado
`public/models/trevvos-citizen.glb` (54.808 bytes, autoria Trevvos GTA contributors,
[MIT](../../public/models/LICENSE.txt)). Roupas/variações e animação de repouso
desta entrega são originais Trevvos GTA contributors, disponibilizadas sob os
mesmos termos MIT desse aviso. Nenhum modelo/textura externo novo. O humano CC0
do jogador, fallback e clipes não mudam; #29 não foi corrigida.

Um pool de 24 rigs lógicos compartilha 17 batches instanciados, geometria/material,
sem esqueleto/mixer/textura por NPC. Marcha consome distância efetiva; repouso tem
respiração sutil. PBR simples, sombras por perfil; partes pequenas saem a 35 m e
corpo faz fade entre 80–95 m. Culling é por batch/câmera nativa, conservando casters
fora da visão principal. Materiais de profundidade também usam fade e são descartados.
O estilo é deliberadamente low-poly; não são humanos fotorrealistas. NPCs ainda
são silenciosos, sem diálogos/áudio de multidão. Não aumentamos vozes da L2.

`pedestrianGraph`/`pedestrians` são puros; `pedestrianSession` integra dados/ambiente
e loop existente; `pedestrianVisual` apresenta; `PedestrianPanel` controla. Modelo
carrega uma vez por sessão, com retry sem reiniciar mundo. Descarte idempotente
libera instâncias, buffers, materiais/depth, template, preparação e agentes; resposta
tardia é descartada. Nenhuma região adicional, dependência ou serviço foi adicionado.

## Validação e evidências

```sh
npm run check
npm run test:e2e -- --trace off --grep-invert "bicycle proximity|bicycle envelope|two continuous"
node scripts/compare-steps.mjs
node scripts/benchmark-pedestrians.mjs http://127.0.0.1:5173 all
```

Para capturar: `TREVVOS_CAPTURE_NPCS=1` no ambiente, depois
`node scripts/capture-sound.mjs http://127.0.0.1:5173 docs/playtests/issue-43` e
`node scripts/verify-sound-video.mjs docs/playtests/issue-43`.
No Windows desta máquina, Chromium local em
`$env:PLAYWRIGHT_BROWSERS_PATH="$env:TEMP/trevvos-gta-playwright"`.
Não rode testes pesados, captura e benchmarks juntos.

TDD cobriu grafo/rotas, bloqueios/suporte ausente, densidade, IDs/seed, pausa,
spawn, frequência, separação, fade/retorno e recursos; teste adicional no snapshot
real verifica pés fora dos footprints/mobiliário. O teste do envelope da bicicleta
falhou antes da correção. Navegador verifica caminhada, controles, clima, bicicleta,
falha/retry/cleanup e preservação da sessão. A regressão regional faz ida/volta ao
Largo com falha/retry e áudio/NPCs ativos. Foram omitidos os mesmos três replays
longos redundantes: bicicleta Praça–Mercado, guarda da bicicleta e dois ciclos
pedestres completos; mecânica/streaming principais não mudaram. Sem telefone físico.

Capturas e vídeo são da aplicação real; créditos do cenário: ©
[OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL;
relevo Mapzen/Tilezen/AWS e assets conforme [fontes](../graphics-lab/sources.md).
Preserve estes créditos ao compartilhar o vídeo de canvas. Faixa de áudio é a
mixagem Web Audio capturada, sem microfone nem trilha importada.

## Medições

Windows, Ryzen 7 5700U/Radeon integrada, Chromium 160, ANGLE D3D11 real,
1280×800, DPR 1, sem throttle. Mesmos presets/replays, relógio pausado, 1.200 ticks
de aquecimento + 600 de medição a 60 Hz de simulação/rAF nativo; bike tem 30 ticks
extras para montar. Áudio desligado nos dois lados para isolar NPCs. FPS/frame/p95
de frame são janela móvel final do HUD; CPU/GPU cobrem a amostra toda. GPU usa
apenas queries válidas não-disjoint. Calls/triângulos também incluem média/p95,
pois o passe de sombras não ocorre em todo frame. Uma amostra por condição não
estabelece causalidade estatística nem garantia de 60 FPS. Brutos versionados em
`issue-43/*-world.json`, com hashes, população, arrays estimados, memória e hitches.

| Condição / perfil | NPCs | FPS off → on | GPU média off → on (ms) | GPU p95 off → on (ms) | CPU NPC simulação / animação média (ms/frame) |
|---|---:|---:|---:|---:|---:|
| Dia / equilibrado, caminhada | 16 | 60 → 57,6 | 8,65 → 8,83 | 20,88 → 22,58 | 0,214 / 0,328 |
| Noite / equilibrado, Figueira/obstáculos | 6 | 60 → 60 | 9,04 → 9,75 | 21,46 → 22,20 | 0,114 / 0,180 |
| Chuva / equilibrado, bicicleta | 6 | 46,5 → 59,0 | 11,11 → 10,37 | 23,58 → 24,31 | 0,112 / 0,210 |
| Dia / leve, mesma vista estática | 8 | 60 → 60 | 8,84 → 9,14 | 19,44 → 19,65 | 0,112 / 0,174 |

- Maior custo estável observado: **0,542 ms/frame** de simulação + apresentação
  no dia; p95 separados 0,9/0,5 ms. Preparação inicial teve pico de **3,3 ms**,
  ultrapassando a fatia suave declarada. No equilíbrio diurno, calls médias
  **368,5 → 402,5** (+9,2%) e triângulos **488.576 → 497.393** (+1,8%). Noite:
  362,2 → 378,8 calls; chuva/bike: 493,9 → 527,0; leve: 251 → 264,4.
  O custo gráfico existe; conservamos 16 como hipótese inicial, não garantia.
- GPU média aumentou **2,1% / 7,9% / 3,4%** no dia/noite/leve. Chuva apresentou
  GPU média menor com NPCs, mas p95 maior: não interpretamos isso como otimização
  causada por adicionar agentes. O baseline sem NPCs também caiu a 46,5 FPS.
  Frame médio/p95 diurno 16,67/16,7 → 17,36/16,8 ms; chuva 21,53/33,4 →
  16,94/16,8 ms. Variabilidade do desktop e amostra única limitam causalidade.
- CPU render média off/on: dia 5,23/5,29 ms; noite 4,98/5,06; chuva 6,70/6,85;
  leve 3,32/3,35. Física do jogador nos snapshots: 0,054–0,173 ms, preservada a
  120 Hz. Posições, distâncias e câmeras finais dos pares são idênticas.
- Arrays privados estimados do pool: **67.680 bytes desligado / 72.576 ligado**
  (cores inicializadas), além do template de 54.808 bytes, objetos JS/índices e
  custos nativos não mensurados. Não é medição de VRAM. Sem atualização NPC contínua
  após desativar e terminar o fade. Heap aproximado 116–188 MB, com coleta/buckets;
  não atribuir sua variação exclusivamente aos NPCs. Carga inicial 3,36–4,57 s.
- Houve **4 long tasks de medição, máximo 70 ms**, e preparação de até 2.380 ms.
  Hitches não foram removidos nem ocultados. Máximo seis regiões / cerca de
  40,3 MiB regionais estimados, mantendo orçamento de 64 MiB. Nenhum asset novo
  de runtime além do reuso do GLB original. Todos os hashes de fontes dos oito
  brutos coincidem com o código final usado na medição.
- O harness interrompeu o encerramento após seis amostras válidas por uma rota
  Playwright ainda pendente. Passou a aguardar `unrouteAll` antes de fechar;
  apenas o par leve restante foi repetido. Falha de teardown não foi tratada
  como aprovação do comando completo nem como problema demonstrado da aplicação.

[Bicicleta](issue-43/bicycle.png) · [praça diurna](issue-43/pedestrians-day.png) ·
[inspeção próxima](issue-43/pedestrians-close.png) ·
[noite](issue-43/night-controls.png) · [chuva](issue-43/rain-controls.png) ·
[vídeo real com áudio](issue-43/soundscape.webm).
WebM VP9/Opus, 6.629.960 bytes, **42,6 s**, uma faixa de vídeo e uma de áudio.
Decodificação de verificação estéreo: RMS 0,01683, pico 0,12254, sem silêncio
integral/clipping observado. [Captura](issue-43/capture.json) e
[verificação](issue-43/video-audio.json) registram taxas/condições; decoder pode
reamostrar ao sample rate do seu contexto. Isso não comprova qualidade auditiva.

Lint, typecheck, **190 testes unitários / 35 arquivos**, assets original/humano/
regiões/PCM e build aprovados. **36 cenários selecionados de Playwright passaram**
em 12,3 min, incluindo novos controles/retry/cleanup e ida/volta regional com
NPCs/áudio ativos. As três omissões estão explicitadas acima. CI é acompanhada
no PR; escuta e homologação humana permanecem necessárias. O build mantém o
aviso preexistente de chunks >500 kB.
