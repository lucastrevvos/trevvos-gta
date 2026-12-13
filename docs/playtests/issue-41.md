# Living City Lab L2 — áudio urbano (#41)

PR #40 homologado foi integrado por squash em `72de7fd9e367dd7b2acd9a0767dea8dfed1c9334`;
#39 Done. Esta entrega modifica somente a paisagem sonora. #29/#36 continuam Backlog.

## Homologação local

```sh
npm ci
npm run dev -- --port 5173 --strictPort
```

Abra <http://127.0.0.1:5173/graphics-lab?clock=paused>. Em **Laboratório e fontes →
Paisagem sonora**, clique **Ativar áudio**. O padrão é desligado; volume mestre
45%, ambiente 65%, locomoção 60%. Use fones e ajuste o volume físico.
Os três volumes e **Silenciar áudio** não reiniciam a sessão.

1. Ouça a Praça XV e aproxime-se da Figueira: pássaros mais presentes, com timbre
   e intensidade diferentes. Caminhe até Alfândega/Mercado: ruído urbano distante
   mais grave na Alfândega e mais agudo/intenso no Mercado. A mudança é gradual
   por distância. São interpretações sintéticas, não gravações de Florianópolis.
2. Pare, caminhe, corra (Shift) e pressione contra obstáculo: impactos acompanham
   distância efetiva; não há passos parado/bloqueado. O final de um impacto já
   disparado pode durar até 180 ms. E monta/desmonta; roda/pedalada seguem velocidade
   efetiva e não geram passos. Piso é genérico: não alegamos classificação cadastral.
3. Compare tarde, noite e chuva nos controles ambientais. Noite acalma a cidade,
   reduz aves e acrescenta textura noturna; chuva mascara aves e aumenta vento/água.
   Pausar o **relógio** congela horário, mas mantém paisagem sonora e locomoção.
4. Troque de janela: fade e suspensão. Retorne: tenta retomar o mesmo contexto;
   se o navegador exigir novo gesto, desative/ative. Teste mute, volumes e perfil.
   Explore e retorne: fontes das regiões retiradas terminam; nenhum terreno é
   liberado antecipadamente por áudio. Bicicleta estacionada e relógio são preservados.
5. Compare `/` (MapLibre, sem este áudio) e `/graphics-lab?streaming=off` (recorte
   estático com áudio). As fontes de sons devem ser homologadas por escuta humana;
   testes de RMS/estado não avaliam naturalidade, fadiga ou conforto auditivo.

## Decisão e contratos

- `soundModel.ts`: estado/regras puros, seleção e atenuação de âncoras, blends,
  cadência por distância, alternância de modalidade e clamp de volumes. TDD começou
  com módulo inexistente; testes de lifecycle identificaram retry preso e contagem
  de impactos descartados, corrigidos antes de integração.
- `soundAssets.ts`: nove buffers PCM determinísticos, reutilizados pelo contexto.
  [Manifesto](../graphics-lab/sound-assets-41.json) contém autoria, licença, duração,
  canais, bytes e SHA da exportação de referência. Originais Trevvos/MIT, incluindo
  síntese/variações de passos ([licença integral](../graphics-lab/sound-LICENSE.txt)). Nenhuma gravação, voz inteligível, música ou arquivo
  externo. São **3.575.628 bytes PCM (3,41 MiB)** após ativar; zero download de áudio.
  Hashes Float32 identificam a referência Windows; verificação portátil valida
  duração/bytes/energia/DC/pico, tolerando diferenças mínimas de libm entre sistemas.
- `soundscape.ts`: Web Audio nativa, sem dependência nova, com buses ambiente e
  locomoção, mestre, compressor e envelopes exponenciais. Listener usa a posição
  e orientação reais da câmera Three.js (X leste, Y cima, −Z norte). Panners locais
  usam metros, pan equal-power e atenuação inversa explícita com fade no alcance.
- Apenas `world.places` **residentes** fornece âncoras pelos IDs OSM já existentes,
  com altura do solo +2/+3 m. Retirada faz fade/stop; reposição espera a voz anterior
  terminar. Máximo de **7 loops + 2 impactos = 9 fontes / 27 nós próprios**. Impactos
  excedentes são descartados; não há fila de som atrasado nem consulta ao catálogo
  completo. Seleção de âncoras a 4 Hz, controle de ganhos/listener a 20 Hz e envelopes
  nativos entre atualizações (controle limitado a 20 Hz). Sem RAF adicional.
  Slots mantêm IDs ao mudar prioridade; retirada é percebida em até 250 ms,
  seguida de fade/stop de 120 ms.
- Uma sessão possui um contexto, criado e `resume()` solicitado dentro do gesto.
  Mute/desativação/blur fazem fade de 120 ms e suspendem DSP, mantendo buffers para
  retorno sem duplicação. Impactos são interrompidos; distância acumulada em pausa
  não vira rajada. Retorno de foco tenta `resume`; bloqueio permanece recuperável.
  Encerramento, retry do mundo, StrictMode e context loss retiram listeners/timers,
  encerram automações/fontes, desconectam nós e fecham contexto. Falhas de
  inicialização/atualização ficam restritas ao áudio. Não há decode/download no app.
- Emissores recebem apenas posição, ambiente e movimento, um ponto simples para
  futuras fontes. Nenhum comportamento NPC/tráfego foi implementado. Rejeitamos
  engine/biblioteca extra, HRTF por fonte, oclusão, reverb e áudio gravado sem licença.

## Evidências e reprodução

[Dia e controles](issue-41/day-controls.png) · [caminhada](issue-41/walk.png) ·
[bicicleta](issue-41/bicycle.png) · [noite](issue-41/night-controls.png) ·
[chuva](issue-41/rain-controls.png) · [vídeo real com som](issue-41/soundscape.webm).
Cenário: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
dados ODbL; relevo Terrarium/AWS e representações originais conforme
[fontes e licenças](../graphics-lab/sources.md). Preserve estes créditos ao compartilhar.
O vídeo captura canvas e uma derivação da **mesma mixagem enviada à saída Web Audio**,
sem microfone nem trilha importada. HUD aparece nas capturas. WebM VP9/Opus,
48 kHz, uma faixa de vídeo e uma de áudio; [registro](issue-41/capture.json).
O arquivo de 6.337.825 bytes foi decodificado novamente: **37,02 s, estéreo,
RMS 0,01799 e pico 0,1883**, sem silêncio integral/clipping observado
([validação](issue-41/video-audio.json)). Isso não substitui avaliação auditiva.
Método baseado em [canvas.captureStream](https://www.w3.org/TR/mediacapture-fromelement/)
e [MediaStreamAudioDestinationNode](https://www.w3.org/TR/webaudio/).

```sh
npm run check
npm run test:e2e -- --trace off --grep-invert "bicycle proximity|bicycle envelope|two continuous"
node scripts/capture-sound.mjs http://127.0.0.1:5173
node scripts/verify-sound-video.mjs
node scripts/benchmark-sound.mjs http://127.0.0.1:5173
```

No Windows, defina `PLAYWRIGHT_BROWSERS_PATH` para o Chromium local instalado;
nesta máquina, `$env:PLAYWRIGHT_BROWSERS_PATH="$env:TEMP/trevvos-gta-playwright"`.
Não rode captura, E2E e benchmark ao mesmo tempo. Os três testes omitidos são os
percursos longos de bicicleta/guarda e dois ciclos pedestres completos, já homologados
e sem alteração de física/streaming. O caso de falha/retry regional permanece na
seleção, agora **com áudio ativo**. Testes de regras/fake cobrem fontes retiradas,
pool, posição, modo, delta suspenso e cleanup; regressão inclui MapLibre, estático,
ambiente, avatar/fallback, controles, perfis e física. Não foi testado telefone físico.

## Desempenho e limites

Referência: Windows, AMD Ryzen 7 5700U / Radeon integrada, Chromium 160.0.8195.19,
ANGLE D3D11 real, viewport 1280×800, DPR 1, perfil equilibrado, sem throttle.
Dois pares por condição, ordem off/on e on/off; 120 ticks de aquecimento (+30 para
montar), **600 ticks de simulação a 60 Hz** medidos com rAF nativo, 14h pausadas.
Dia: caminhada lateral 14,819 m. Chuva: bicicleta 19,331 m, incluindo colisão.
Posições/câmeras finais dos pares são idênticas; regiões continuam limitadas a seis.
Brutos `issue-41/*-world.json` registram hashes/fontes/assets, CPU/GPU, long tasks,
memória aproximada e carga. GPU usa somente queries não-disjoint; CPU JS de áudio
é medida somente nas atualizações de controle (20 Hz), **não inclui thread DSP**.
FPS/frame/p95 de frame vêm da janela móvel final do HUD; CPU/GPU instrumentadas
cobrem a amostra inteira. Contagens de draw calls/triângulos são instantâneas.
Os hashes dos benchmarks antecedem apenas a calibração final dos impactos de
corrida (1,5 m, metade do ciclo visual de 3 m). Os replays medidos usam walk/bicycle,
sem executar essa ramificação. Vídeo e testes do áudio foram repetidos após ajuste;
renderização, simulação, velocidades e clipes não foram alterados.

| Par / condição | FPS off → on | p95 frame off → on (ms) | GPU média off → on (ms) | CPU JS áudio média / p95 (ms) |
|---|---:|---:|---:|---:|
| 1 · dia / a pé | 60 → 60 | 16,8 → 16,8 | 8,18 → 7,97 | 0,099 / 0,200 |
| 2 · dia / a pé | 49,3 → 55,4 | 66,6 → 33,3 | 13,49 → 10,47 | 0,136 / 0,300 |
| 1 · chuva / bicicleta | 60 → 60 | 16,8 → 16,7 | 10,65 → 10,55 | 0,113 / 0,200 |
| 2 · chuva / bicicleta | 60 → **24,6** | 16,7 → **50,1** | 15,04 → **25,56** | 0,139 / 0,300 |
| 3 · chuva / bicicleta (repetição dirigida) | 59,0 → 59,5 | 16,8 → 16,8 | 7,68 → 8,11 | 0,099 / 0,200 |

- A segunda rodada apresentou grande instabilidade também desligada (dia: 15
  long tasks, até 66,6 ms no p95 de frame). A queda de chuva ligada corresponde
  a **+70% de GPU média** frente ao par desligado e 12 long tasks. A repetição
  dirigida não reproduziu essa queda: +0,43 ms/+5,7% de GPU média, p95 de GPU
  16,24 → 14,86 ms e nenhum long task durante medição. A primeira rodada também
  não a reproduziu. Não há evidência suficiente para atribuir causa exclusiva ao
  áudio ou excluir interferência/contensão do desktop. Não alegamos 60 FPS
  garantidos nem regressão universalmente ausente. Nenhuma alteração de sombras,
  LOD ou geografia foi feita para mascarar resultados.
- Áudio ligado custa cerca de **0,099–0,139 ms por atualização a 20 Hz**, p95
  0,2–0,3 ms; aproximadamente 2–2,8 ms de JS por segundo, além do DSP não mensurado.
  Desligado: zero contexto/buffers/fontes, regras não são processadas. Ligado:
  3,41 MiB PCM, 5–8 fontes observadas nas capturas/finais (limite testado 9),
  23–26 nós observados (limite 27). Desativar suspende, buffers ficam reutilizáveis
  até terminar a sessão. Vozes espaciais somem ao descarregar e não duplicam na volta.
- Física média nos snapshots: 0,072–0,249 ms. GPU p95 de todos os pares:
  13,30–29,86 ms; CPU render média: 4,64–10,15 ms. Draw calls finais:
  caminhada 247–378 e bicicleta 522; triângulos finais 305.131–495.998.
  A contagem é instantânea, incluindo atualização periódica de sombras, não média
  da cena; os pares de bicicleta e o primeiro par a pé têm geometria/contagens
  finais iguais. O áudio não cria objetos Three.js nem outro renderer.
- Carga do mundo antes da ativação: 2,63–5,57 s; heap aproximado do HUD
  109–139 MB, com buckets/coleta e buffers nativos não integralmente mensurados.
  Houve long tasks de preparação de até 2.581 ms e de medição de até 76 ms.
  Inicialização/síntese estão no aquecimento, não no custo estável de controle;
  não medimos separadamente CPU da thread de áudio, latência física ou memória DSP.
  Máximo de seis regiões, sem aumento do orçamento. Arquivos GLB/geográficos
  preservados; únicos assets sonoros são os buffers gerados, sem transferência HTTP.

Verificações: lint, typecheck, **177 testes / 31 arquivos**, assets original/humano/
regiões/PCM e build aprovados. **34 cenários distintos de Playwright aprovados**;
os dois cenários de áudio foram repetidos após calibração final. As três omissões
estão explicitadas acima. CI é acompanhada no PR. O build mantém o aviso preexistente
de chunks maiores que 500 kB; nenhuma dependência foi adicionada.

Não há oclusão/reverberação, vozes de pessoas, tráfego funcional, mapeamento preciso
de materiais acústicos ou garantia de qualidade auditiva AAA. A referência ambiental
urbana é provisória. Mercado parcialmente encoberto (#36), rosto/caminhada (#29)
permanecem inalterados. Sem novos serviços, credenciais, dependências ou expansão.
