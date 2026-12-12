# Homologação — física de locomoção (#30)

Entrega exclusiva de controle e contato, a partir da `main` `12b3c10` (squash do
PR #28 após CI aprovada). A #27 foi fechada e movida para Done. A #29 permanece
em Backlog: rosto e caminhada não foram refinados. O aceite anterior foi **13/14
com ressalvas, nota 7/10**, não aprovação integral.

## Executar e experimentar

```powershell
git fetch origin
git switch feat/30-locomotion-physics
npm ci
npm run dev
```

Abra <http://127.0.0.1:5173/graphics-lab> (ou a porta impressa pelo Vite).
O servidor disponibilizado para este playtest usa somente loopback. `/` mantém
o protótipo MapLibre. Não é necessário backend, credencial ou serviço pago.

1. Clique em **Explorar cenário**. Segure D/W/setas: há uma aceleração breve até
   1,5 m/s. Segure Shift: acelera até 4,5 m/s. Soltar Shift reduz gradualmente.
2. Solte a direção durante corrida: o corpo percorre uma distância de frenagem,
   depois estabiliza. Inverta a direção: primeiro freia, depois vira.
3. Use **Ponto de observação → Catedral Metropolitana**. Caminhe com S e D,
   inspecione o apoio no piso inclinado e as mudanças de pavimentação. O DEM é
   aproximado e não foi ajustado para esta entrega.
4. No ponto **Velha Figueira**, corra com W até o cercamento/apoios. Combine D ou A
   para contornar o obstáculo; recue com S. Em parede oblíqua, deslizar pode mudar
   X e Z: bloquear contato não significa congelar um eixo global.
5. Arraste para orbitar e use a roda. Perder foco, ocultar a aba ou Esc deve parar
   imediatamente, sem conservar impulso na retomada. Soltar a tecla com foco,
   por sua vez, usa frenagem normal.
6. Em **Laboratório e fontes → Desempenho e diagnóstico**, confira velocidade
   efetiva, distância, apoio, inclinação, CPU física média/p95 e subpassos. Teste
   perfis, comparação com original, recuperação e retorno ao MapLibre.

Configuração, algoritmos, decisão sobre Rapier e limites estão em
[locomotion-30.md](../graphics-lab/locomotion-30.md).

## Evidência real

[Vídeo de gameplay, 38,32 s](issue-30/gameplay.webm), capturado do Chromium com
Vite/React StrictMode, 1280×800 DPR1, codificado em VP9 960×600 a 25 fps. Contém
as recargas reais ao trocar de ponto de observação; não é render offline, cenário
sintético ou animação produzida separadamente. [Eventos e telemetria](issue-30/gameplay.json)
registram 17 marcos, sem erro JS ou requisição externa. Os valores vêm do mesmo
snapshot DOM, publicado a cerca de 4 Hz; não são captura de movimento a cada frame.

| Trecho aproximado | Demonstração |
| --- | --- |
| 5–6 s | Repouso → caminhada, velocidade parcial e máxima |
| 6–9 s | Caminhada → corrida → frenagem → repouso |
| 10–14 s | Reversão, mudança de direção e órbita |
| 17–25 s | Caminhada/repouso em inclinação DEM de aproximadamente 7,3–7,7° |
| 28–38 s | Colisão na Figueira, movimento lateral e recuo |

Capturas reais; cenário, sol, assets e presets permanecem os anteriores:

| Contexto anterior, mesma câmera inicial | Depois, mesma câmera inicial |
| --- | --- |
| ![Antes](issue-30/before-desktop.png) | ![Depois](issue-30/after-desktop.png) |

| Corrida | Frenagem |
| --- | --- |
| ![Corrida](issue-30/run.png) | ![Frenagem](issue-30/braking.png) |

| Inclinação junto à Catedral | Colisão junto à Figueira |
| --- | --- |
| ![Apoio em inclinação real aproximada](issue-30/slope.png) | ![Colisão](issue-30/collision.png) |

Também disponíveis: [caminhada](issue-30/walk.png), [direção](issue-30/direction.png),
[pavimentação](issue-30/pavement.png) e [movimento lateral](issue-30/wall-slide.png).
Rosto/clipe de caminhada são os mesmos da #27; a comparação não reivindica ganho
artístico. As poses idle respiram e não são sincronizadas ao mesmo keyframe.

## Referência mensurável

Hardware conferido nesta execução: **AMD Ryzen 7 5700U, Radeon integrada**, driver
30.0.13014.8, Windows 11 Home 10.0.26300; Chromium **160.0.8195.19**, ANGLE D3D11
(`AMD Radeon(TM) Graphics (0x0000164C), vs_5_0 ps_5_0`). Viewport 1280×800, DPR1,
sem CPU throttle. Mesmo ambiente de referência da #27. Nenhum outro processo de
captura/benchmark gráfico foi executado simultaneamente ao benchmark desktop.

A versão anterior foi medida novamente antes de alterar a física. O roteiro
continua sendo o da #27: nova navegação por perfil, espera inicial e D por 3,5 s.
Caches do navegador/OS não são esvaziados; cargas representam essa sequência,
não um download frio de produção.
O controle novo acelera, portanto a posição final/culling não é idêntica ao controle
de velocidade instantânea. Isso explica pequenas diferenças de triângulos/calls;
não foi adicionada geometria ao mundo. Foram preservados os presets para inspeção
estática, os dados e os modelos.

Dados brutos: [antes](issue-30/before-performance.json),
[depois](issue-30/after-performance.json), [viewport estreito](issue-30/mobile-performance.json).
A [medição adicional na validação final](issue-30/validation-performance.json)
também manteve 60 FPS, com física média de 0,392–0,412 ms por frame nos quatro perfis.

| Perfil | FPS antes → depois | Frame médio / p95 depois (ms) | Calls antes → depois | Triângulos antes → depois | Carga antes → depois (ms) | CPU física média / p95 (ms/frame) |
| --- | --- | --- | --- | --- | --- | --- |
| Equilibrado | 60 → 60 | 16,67 / 16,7 | 251 → 251 | 588.687 → 588.703 | 1.065 → 1.031 | 0,407 / 0,700 |
| Leve | 60 → 60 | 16,67 / 16,8 | 148 → 149 | 427.258 → 428.818 | 1.097 → 1.068 | 0,430 / 0,700 |
| Alto | 60 → 60 | 16,67 / 16,8 | 252 → 252 | 588.703 → 590.227 | 1.091 → 1.057 | 0,397 / 0,600 |
| Sem sol, leve | 60 → 60 | 16,67 / 16,7 | 148 → 148 | 427.258 → 427.258 | 1.107 → 1.004 | 0,407 / 0,600 |

Heap reportado pelo navegador: antes e depois **81,4 MB** na amostra
registrada. Isso não prova igualdade de memória: GC, carregamento e a
granularidade do contador variam entre execuções; medições exploratórias também
variaram entre aproximadamente 72,2 e 109 MB. Heap não é VRAM.

Viewport 390×844 DPR1 no **mesmo desktop**, perfil leve: 54,5 FPS, média 18,34 ms,
p95 16,7 ms, 73 calls, 422.410 triângulos, carga 1.136 ms; física 0,446/0,800 ms.
A janela curta ainda inclui outliers de inicialização, por isso média pode exceder
p95. Isso não é teste de celular físico nem garantia de desempenho móvel.

O contador físico envolve leitura de entrada e `updatePlayer`; exclui Mixer,
câmera, React e render. Média/p95 vêm de até 120 amostras de chamadas por frame,
comumente dois passos internos. `performance.now()` tem resolução limitada e
inclui pausas de execução/GC. FPS/frame time usam rAF e não medem throughput de
GPU; 60 Hz não prova folga de orçamento. Sombras continuam tendo o mesmo custo
visual e a comparação sem sol está registrada separadamente.

### Custo CPU suplementar, antes versus depois

[Microbenchmark reproduzível](issue-30/physics-cpu-comparison.json), sem renderer:
mesmo mundo real com **307 colisores**, mesma origem e entrada a 60 Hz. O script
extrai somente player/physics do commit `12b3c10` para cache ignorado; o mundo e
as funções de altura são compartilhados. Cada chamada é reposta na mesma posição
e velocidade de cruzeiro. São 600 chamadas de aquecimento e 30 lotes de 100 por
modo/versão. O cronômetro inclui o reset comum e consulta de altura.

| Modo | Média anterior → nova (ms/chamada) | p95 de médias de lote anterior → novo (ms) |
| --- | --- | --- |
| Idle | 0,0323 → 0,1701 | 0,036 → 0,193 |
| Walk | 0,0827 → 0,1798 | 0,093 → 0,205 |
| Run | 0,0789 → 0,1829 | 0,091 → 0,206 |

A simulação custa mais: aproximadamente **2,2–2,3× em cruzeiro**, além de mais
trabalho em idle para avaliar apoio. Isso é uma regressão de custo CPU, compatível
com os dois passos fixos e consultas adicionais. O microbenchmark não substitui
o teste em gameplay e seu p95 **não é** p95 por frame. As medições completas acima
mantiveram 60 FPS no hardware de referência.

Assets permanecem byte a byte os da #27: GLB humano **1.789.516 B**, locomotion
**79.076 B**, decoders Basis **584.862 B** (total desses arquivos **2.453.454 B**),
GLB original **54.808 B**, JSON geográficos **199.379 B** e aviso dos dados
**3.533 B**. Não houve dependência
nova. Chunk JS do Lab: aproximadamente **147,20 → 153,16 kB** minificado,
54,96 → 57,04 kB gzip. Os chunks grandes de Three/MapLibre e as cópias de decoder
emitidas pelo Vite continuam sendo limitações existentes, sem ocultar o aviso do build.

## Verificações e limites

TDD: [commit inicial dos testes](https://github.com/lucastrevvos/trevvos-gta/commit/d924eba),
primeira execução 9 falhas / 3 aprovações. Foram acrescentadas regressões em
vermelho para subida em queda e aumento de velocidade ao entrar em rampa, depois
corrigidas. Ver [decisões e cobertura](../graphics-lab/locomotion-30.md#tdd-e-limites).

- `npm run check`: lint, typecheck, **121 testes / 20 arquivos**, verificação
  reproduzível do GLB original, SHA do humano/corrida e build aprovados.
- Playwright inclui os cenários anteriores de MapLibre e os dois novos de física:
  aceleração/frenagem/reversão/apoio e cadência sintética de 10 Hz com colisão/blur.
  **Execução integral final: 25/25 aprovados em 6,0 minutos.** O caso de 10 Hz
  também passou duas vezes em uma reexecução isolada antes da rodada final.
- Os testes de colisão oblíqua verificam não penetração nos footprints reais,
  permitindo deslizamento. O trajeto antigo podia contornar seu primeiro canto;
  o cenário composto usa agora o preset da Figueira para contato reproduzível.
- Revisão React: mesma sessão por montagem, cleanup preservado, nenhum listener
  novo no HUD, telemetria limitada a 4 Hz, SVG/minimapa e controles acessíveis.
- Sem erro JS/requisição externa na captura do Lab. Falhas de dados/modelo/textura,
  retry, fallback, rota, contexto perdido e retorno ao MapLibre permanecem testados.

Não há motor de corpos rígidos, recuperação de spawn arbitrário dentro de prédio,
múltiplos pisos, foot IK, salto, queda animada ou novos clipes. Obstáculos mantêm
o envelope vertical anterior. Rampas/curbs são a representação física do DEM e
pisos aproximados existentes, sem promessa de levantamento urbano. Testes unitários
sintéticos cobrem quedas de 1 m, rampas íngremes e degraus altos; essas fixtures
não aparecem na cidade/vídeo. Sem rosto novo, veículos, backend ou expansão.

## Reproduzir evidências

```powershell
npm run check
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:TEMP/trevvos-gta-playwright"
# Se ainda não houver Chromium nesse caminho:
npx playwright install chromium
npm run test:e2e
# Com o dev server disponível em 5173:
node scripts/benchmark-locomotion.mjs
node scripts/capture-locomotion.mjs
```

O benchmark CPU precisa do objeto Git `12b3c10` disponível localmente. O gravador
usa o ffmpeg instalado pelo Playwright neste ambiente; `TREVVOS_FFMPEG` permite
indicar outro executável local. Vídeos e screenshots são artefatos de homologação,
com as atribuições dos dados/assets visíveis. Licenças e fontes não mudaram:
[geografia](../graphics-lab/sources.md), [modelo/texturas/animações](../graphics-lab/character-27.md).

O PR desta entrega permanece aberto para revisão, sem merge antes do aceite do PO.
