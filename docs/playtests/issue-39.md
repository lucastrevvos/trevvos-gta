# Living City Lab L1 — ambiente simulado (#39)

Base homologada: `cbc981b` (PR #38, Playtest #012: 15/15, nota 7/10).
Main atualizada; #37 Done; #29/#36 Backlog. Sem expansão ou correção artística.

## Homologar

```powershell
git fetch origin
git switch feat/39-living-city-atmosphere
npm ci
npm run dev
```

Abra <http://127.0.0.1:5173/graphics-lab>. Em **Laboratório e fontes**:

- Manhã 08h, Tarde 14h, Pôr do sol 17h30 e Noite 22h; horário manual também disponível.
- Padrão 14h, 60 segundos virtuais por segundo: 24h em 24 minutos ativos. Velocidade
  0–3.600; pausa interrompe só o relógio, permitindo ajustar hora/clima.
- Céu limpo, nublado e chuva; efeitos de chuva/piso molhado podem ser desativados.
- Transições são graduais: horário usa o arco curto e leva cerca de 12s para
  acomodar mudanças grandes; clima aproxima em 2s e seca mais devagar (18s).
- E monta/desmonta; WASD/setas, S freia, Shift+S recua. O ambiente não reinicia a sessão.

Modo reproduzível: `?clock=paused&hour=14&weather=clear` (ou `rain`/`cloudy`).
`?environment=reference` mantém iluminação fixa anterior, sem edição ambiental;
`streaming=off` e `/` MapLibre continuam disponíveis. Não usa relógio real ou API.

## Contratos e recursos

`environment.ts` mantém horário, alvo, velocidade, pausa, cobertura, chuva e
umidade; snapshot destacado/imutável permite futuras consultas por NPCs/veículos.
Nenhum comportamento desses sistemas foi implementado. Delta >250 ms ou inválido
é ignorado; não há recuperação de tempo offline. Pausa/foco não gera salto de hora.

`environmentVisual.ts` consome o snapshot. Céu procedural original MIT, gradiente,
sol/estrelas/nuvens; trajetória artística orientada leste–oeste, sem precisão
astronômica/estações. Uma luz direcional e uma hemisférica existentes variam;
sombras solares deixam de ser atualizadas à noite. Luzes de poste sem sombra
usam pool fixo: 0 no leve, 1 equilibrado, 2 alto, com troca amortecida entre
luminárias próximas. Bulbos/janelas usam emissividade; posições são preservadas.

Chuva: um draw de linhas, buffer/seeds fixos **18.432 bytes**, 64/256/512 gotas
por perfil, volume local seguindo o jogador. Sem geometria/textura por frame.
Pavimento molhado altera cor/roughness de materiais compartilhados e cópias LOD;
não modifica atrito, física, DEM ou traçados. Sem pós-processamento/dependência nova.
Descarte é idempotente e separado do palette/leases; mudar ambiente não reabre fetches.
Comandos publicam imediatamente para os controles; snapshots de jogo seguem a 4 Hz.

Limites: chuva não colide com telhados e não acumula água; sem reflexos de cenário
ou simulação meteorológica. Luz noturna é estilizada; não é levantamento luminotécnico.
Mercado encoberto (#36), rosto/caminhada (#29), física simplificada e hitches do
streaming permanecem. Sem áudio, NPCs, trânsito, novas modalidades ou serviços pagos.

## Validação e desempenho

TDD de tempo/clima, transição pela meia-noite, cadências 10/60/144 Hz, pausa/delta,
secagem e comandos imediatos. Testes de buffers, perfis, empréstimo de materiais e
descarte; navegador cobre edição sem reset enquanto montado, estacionamento,
retorno a pé, perfis/efeitos e referência estática. Falha/retry de região é
validada com troca para noite/chuva enquanto a fronteira continua bloqueada.

```powershell
npm run check
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:TEMP/trevvos-gta-playwright"
npm run test:e2e -- --trace off --grep-invert "bicycle proximity|bicycle envelope|two continuous"
```

Essa regressão evita repetir os três percursos longos inalterados homologados na
#37; inclui a fronteira/falha/retry, os novos controles e regressões MapLibre/Lab.
Não apresenta esses percursos omitidos como executados novamente.

Benchmarks usam `scripts/benchmark-world.mjs`: mesmo viewport 1280×800/DPR1,
Ryzen 7 5700U/Radeon, driver 30.0.13014.8, RAM 31,4 GiB, Chromium/D3D11.
Poses Praça XV e replay Figueira/colisão da #37; aquecimento 120 ticks, medição
180/480 ticks, simulação fixa 60 Hz/render nativo. Clock pausado, condições iniciais
determinísticas. CPU ambiente separada de física/render; GPU apenas queries válidas,
long tasks de preparação e medição registradas. Sem captura/testes simultâneos.
Heap é aproximado, não VRAM; estimativa regional não representa memória total.

### Resultados

[Dados dos 16 cenários](issue-39/performance.json), com hashes por caso. A pose
estática usa a mesma órbita nativa de inspeção do céu em todos os climas; o replay
Figueira preserva posição/quaternion final da #37. Chuva foi medida com o atributo
GPU corrigido; cenas secas não desenham esse buffer. Não houve testes/capturas paralelos.

| Perfil / ambiente | GPU estático média/p95 ms | GPU trajeto média/p95 ms | Calls / triângulos no trajeto |
|---|---:|---:|---:|
| Equilibrado / referência | 6,94 / 14,98 | 6,93 / 11,94 | 453 / 416.159 |
| Equilibrado / dia | 6,36 / 12,61 | 7,79 / 15,09 | 454 / 494.698 |
| Equilibrado / noite | 5,55 / 14,06 | 8,41 / 17,18 | 342 / 310.674 |
| Equilibrado / chuva | 7,20 / 15,76 | 7,88 / 15,42 | 455 / 494.698 |
| Leve / referência | 5,35 / 10,52 | 7,12 / 13,27 | 342 / 277.408 |
| Leve / dia | 4,94 / 9,88 | 5,92 / 11,75 | 342 / 277.924 |
| Leve / noite | 5,67 / 14,66 | 6,18 / 13,62 | 342 / 277.924 |
| Leve / chuva | 8,29 / 18,75 | 5,74 / 10,85 | 343 / 277.924 |

- HUD: 59–60 FPS, p95 de intervalo rAF 16,7–16,8 ms (janela móvel, não garantia).
  CPU ambiental ativa média 0,041–0,072 ms, p95 máximo 0,300 ms; física média
  0,049–0,119 ms/p95 até 0,200; CPU render média 3,20–5,32 ms/p95 até 8,70.
- Custos observados: no trajeto equilibrado, GPU dia/noite/chuva +12,3%/+21,3%/+13,6%
  contra a referência desta rodada. Inspeção do céu com chuva no leve: **+55,1%**
  de GPU média (+2,95 ms). Não esconder essa regressão atrás de 60 FPS. Todos
  ficaram abaixo de 12/24 ms de GPU média/p95 e 6 ms de CPU render média; amostra
  única e variação do desktop não isolam causalidade de cada componente.
- A #37 registrou GPU 6,467/12,662 ms e CPU render 4,265/6,300 no mesmo replay.
  Nossa referência ficou 6,935/11,939 e 4,479/7,200 ms; consulte os brutos para
  variabilidade. Horário muda casters do sol: triângulos submetidos podem crescer
  sem adicionar geografia. Noite economiza o passe de sombra; nuvens/chuva custam GPU.
- Carga inicial 2,62–3,74 s; preparação teve long task de até **1.650 ms**.
  Durante medição houve eventos de 52/62 ms em dois casos leves. Hitches não
  desapareceram; inicialização não é incluída nas médias pós-aquecimento.
- Cinco regiões residentes nos replays, 38,7 MiB regionais estimados, sem mudar
  limites de 6/64 MiB. Heap quantizado 109–167 MB; 343–503 geometrias WebGL
  registradas e 13–16 texturas usadas. Não são contadores completos de CPU/VRAM.
  Assets geográficos/GLBs mantêm tamanho e SHA; efeitos não adicionam downloads.

### Evidências e verificações

[Dia](issue-39/day.png), [pôr do sol](issue-39/sunset.png),
[noite](issue-39/night.png), [chuva](issue-39/rain.png),
[vídeo real de cerca de um minuto, sem aceleração](issue-39/living-city-demo.webm).
[Integração](issue-39/environment-integration.json): uma navegação, canvas original
preservado e solicitações regionais registradas; controles não fazem acesso HTTP externo.

Lint/typecheck, **168 testes / 29 arquivos**, assets originais/humano/regiões e build
aprovados. **32 cenários distintos de Playwright aprovados**, somando a regressão
relevante e a repetição do caso de recuo corrigido; os três cenários ambientais
foram repetidos com o enquadramento final. O teste legado de recuo passou a esperar
movimento real no HUD a 4 Hz, em lugar de assumir deslocamento após um sleep fixo.
CI é acompanhada no PR. Emulação móvel foi validada; não medimos telefone físico.
