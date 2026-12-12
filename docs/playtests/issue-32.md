# Homologação — otimização gráfica e espacial (#32)

Baseline: `ed788635800d446d780d7e93c9ea6c718dfa63a5`, squash do PR #31 depois da
CI aprovada e do Playtest #009 (13/13, jogabilidade 7/10). A #30 está Done e a #29
permanece Backlog. Esta entrega não expande o mapa nem refina rosto/caminhada.

## Homologação local

```powershell
git fetch origin
git switch feat/32-spatial-optimization
npm ci
npm run dev
```

Abra <http://127.0.0.1:5173/graphics-lab> ou a porta impressa pelo Vite.
O servidor disponibilizado usa loopback. WASD/setas, Shift, mouse/roda e Esc são
os mesmos. A página `/` mantém o MapLibre.

1. Caminhe/corra na praça, vire a câmera e confira fachadas/vegetação distantes.
   As transições são graduais; árvores/prédios não devem sumir inteiros.
2. Use os presets Catedral, Palácio e Figueira para inspecionar os detalhes próximos.
   Caminhe até cercamentos/obstáculos e recue. O LOD não muda os colisores/solo.
3. Alterne Leve/Equilibrado/Alto e luz solar. Os mapas de sombra e opções anteriores
   permanecem disponíveis; trocar perfil pode exigir aquecimento de shader.
4. Em **Laboratório e fontes**, use **Modo de comparação gráfica → Referência**
   para detalhes completos e consulta exaustiva. Trocar o modo reinicia a sessão
   no preset, com Equilibrado/sol padrão; reaplique o perfil antes de comparar.
   View/avatar são preservados no URL.
5. O diagnóstico mostra grupos distantes/em transição, candidatos de colisão e
   superfícies consultadas, além das métricas anteriores. Na referência, consultas
   voltam a percorrer as listas completas. Ao ficar parado, zero colisores varridos
   é esperado; as consultas de apoio continuam sendo medidas separadamente.
6. Confira fallback/retry do avatar e navegação entre Lab/MapLibre. Perder foco
   continua limpando impulso e entrada.

[Decisões, parâmetros, limites e proposta de regiões](../graphics-lab/optimization-32.md).

## Método reproduzível

Baseline registrado **antes de editar src**, no commit de testes `163b616`, com
um worktree separado da versão homologada em 5176. O benchmark percorre oito
casos fixos; foi acrescentado um nono trajeto de colisão, medido também no worktree
imutável. Fontes/dados e imagens anteriores não foram substituídos por um cenário novo.

Ambiente: Ryzen 7 5700U, Radeon integrada, driver 30.0.13014.8, Windows 11 Home,
Chromium 160.0.8195.19, ANGLE D3D11 (`0x0000164C`, vs_5_0/ps_5_0), 1280×800 DPR1,
sem throttle. Caches de navegador/OS retidos; não é download frio de produção.
Primeira carga de cada sequência inclui mais aquecimento. Clocks/GC/driver não
são fixados. Nenhum vídeo ou teste pesado foi executado durante a amostra final.

O harness observa módulos Vite por interceptação HTTP, sem reescrever a aplicação.
Controla ticks de simulação de 1/60 s (física interna 120 Hz): 120 ticks de
aquecimento + 180 de medição; colisão usa 480. Render continua em rAF nativo.
O avatar/câmera percorrem as mesmas distâncias, independentemente de sleeps.
**Todos os oito pares e o trajeto de colisão têm posição/câmera numericamente iguais**.
Capturas são da mesma pose/viewport/sol/perfil; idle tem o mesmo relógio simulado.

Contagem de candidatos adiciona overhead em ambas as versões; não comparar o
tempo absoluto diretamente com a medição não instrumentada da #30. CPU física
vem da chamada de simulação; CPU render é submissão de `renderer.render`, incluindo
trabalho de driver, não tempo de GPU. O custo de animação/câmera/LOD não está no
contador físico. FPS/frame time são intervalos rAF.

GPU: `EXT_disjoint_timer_query_webgl2` foi suportada e forneceu queries não disjoint,
incluindo sombras. Resultados são assíncronos; amostras podem diferir dos 180 ticks
por poucos frames. O tempo elapsed pode refletir filas/agendamento do driver e
não é contador exclusivo de utilização da GPU. Não equivale a CPU render nem deve
ser somado a ela para inferir FPS. Repetições de calibração variaram significativamente;
os dados abaixo são a sequência final, inclusive a regressão observada na colisão.

Dados brutos: [baseline](issue-32/before-world.json),
[baseline de colisão](issue-32/before-collision-world.json),
[depois, nove casos](issue-32/after-world.json),
[comparação de poses/imagens](issue-32/comparison.json),
[calibração de célula 64 m](issue-32/tuning64-world.json).
O baseline registra commit limpo. O depois registra HEAD anterior ao commit final,
`sourceDirty: true` e hashes das fontes efetivamente medidas; essas fontes foram
incluídas no PR. Assets têm tamanho/SHA nos manifests.

## Trabalho gráfico e GPU

Todos os casos estáticos e caminhada registraram cerca de **60 FPS**, média
16,66–16,67 ms e p95 16,7–16,8 ms. Na colisão, referência 59,5 FPS/16,80 ms e
otimizado 60/16,67 ms. Isso **não é a comprovação do ganho**: a redução está no
trabalho submetido e nas consultas. Não há garantia de 60 FPS em outros dispositivos.

| Cena / perfil | Triângulos antes → depois, inclui sombras | Redução | Draw calls antes → depois | GPU média antes → depois (ms) |
| --- | --- | --- | --- | --- |
| Praça / equilibrado | 582.851 → 292.259 | 49,9% | 250 → 342 | 11,016 → 8,222 |
| Catedral / equilibrado | 517.082 → 194.562 | 62,4% | 219 → 293 | 9,088 → 7,518 |
| Palácio / equilibrado | 594.221 → 309.281 | 48,0% | 244 → 312 | 9,747 → 8,267 |
| Figueira / equilibrado | 619.975 → 328.954 | 46,9% | 316 → 403 | 12,021 → 8,905 |
| Praça / leve | 429.086 → 161.490 | 62,4% | 155 → 242 | 9,576 → 8,370 |
| Praça / alto | 582.851 → 292.259 | 49,9% | 250 → 342 | 10,631 → 8,300 |
| Praça / sem sol, leve | 429.086 → 161.490 | 62,4% | 155 → 242 | 8,895 → 8,084 |
| Caminhada / equilibrado | 589.615 → 299.490 | 49,2% | 251 → 344 | 9,208 → 7,251 |
| Colisão / equilibrado | 593.687 → 302.971 | 49,0% | 298 → 380 | **5,829 → 8,480** |

**Custos/regressões:** draw calls aumentaram porque batches globais viraram grupos
com culling local. No trajeto de colisão, GPU média subiu **45,5%**, p95 8,011→16,595 ms,
apesar de menos triângulos. Não foi atribuído automaticamente a ruído: mais draws,
transições e agendamento/driver são fatores não isolados neste ensaio. Portanto
não alegamos ganho uniforme de tempo de GPU. No restante, as médias observadas
caíram 9–26%; p95 de GPU permanece variável (dados completos nos JSONs).

Não foi adotado corte de casters por frustum da câmera principal, redução da
resolução de sombra ou remoção dos marcos. A diferença praça equilibrado−leve
(aproximação do trabalho extra de sombra) passou de 153.765 para 130.769 triângulos,
com o mesmo perfil/mapa. Não é uma medição isolada do tempo do passe de sombras.
Partição/LOD foram mantidos pelo ganho consistente de vértices e consultas; o
plano de regiões exige orçamento de draw calls/CPU, não multiplicação irrestrita.

## Simulação e CPU de submissão

| Caso | CPU física média / p95 antes → depois (ms/frame) | Candidatos colisão antes → depois | Candidatos superfície antes → depois | CPU render média antes → depois (ms) |
| --- | --- | --- | --- | --- |
| Praça parada | 0,277/0,400 → 0,046/0,100 | 0 → 0 | 8.370 → 14 | 3,163 → 3,285 |
| Caminhada fixa | 0,345/0,500 → 0,067/0,100 | 614 → 0 | 8.370 → 14,44 | 3,718 → 3,481 |
| Corrida/colisão | 0,411/0,600 → 0,062/0,100 | 844,89 → 1,67 | 8.370 → 8,89 | 5,425 → 3,750 |

A caminhada na praça não encontra collider no seu volume: a referência examina
todos, o índice devolve zero. O trajeto da Figueira realmente toca/slida em
obstáculos e reduz candidatos em **99,8%**, mantendo contato/posição/câmera exatos.
Consultas de superfície caíram mais de 99,7%. Não houve simplificação da física,
mudança no passo de 120 Hz, no DEM, raio, velocidades ou regras de aceleração.

CPU render não melhorou em todo perfil: praça equilibrado +3,8%, leve +5,8%, sem
sol +14,9%; alto −5,4%, Figueira −23,9%, caminhada −6,4%. A troca de materiais
extras foi limitada às transições; níveis estáveis reutilizam materiais originais.
Esses custos remanescentes são relevantes para CPUs fracas e para expansão.

## Carga, memória e assets

Primeira carga da sequência: 2.669→2.772 ms. Demais presets/perfis, respectivamente:
Catedral 1.290→1.238; Palácio 1.332→1.130; Figueira 1.183→1.311;
leve 1.247→1.203; alto 1.141→1.168; sem sol 1.230→1.141; caminhada 1.161→1.156 ms.
Não se trata de melhoria uniforme de carga; há mais objetos/partições a construir.

Heap aproximado reportado: **139 MB** em ambas as sequências principais; o caso
isolado de colisão anterior registrou 97,4 MB. Contador é quantizado e depende de
GC/caches. Isso não prova igualdade de memória ou ausência de vazamento. Geometrias
residentes observadas na praça: **213→274**, texturas **15→15** (leve 13→13).
Há buffers adicionais de instância e materiais privados de fade, compensados
parcialmente por reutilização. VRAM não foi mensurável por API confiável aqui.

Nenhum asset geográfico/modelo/textura foi alterado. Humanos/GLB, corrida e dados
têm os mesmos hashes nos manifests; geometrias LOD são geradas pelo código MIT.
GLB humano 1.789.516 B, corrida/calibração 79.076 B, Basis JS/WASM 584.862 B,
GLB original 54.808 B, JSON geográficos 199.379 B e aviso 3.533 B. Sem dependência nova.
Chunk JS do Lab: aproximadamente **153,16→162,67 kB**, gzip **57,04→60,14 kB**.
Aviso de chunks grandes de Three/MapLibre permanece explícito no build.

## Qualidade próxima e evidências

Os marcos e a folhagem da Figueira usam os modelos completos; posições, matrizes,
cores, footprint e escala são os mesmos. A [comparação numérica](issue-32/comparison.json)
verificou oito pares de replay/câmera com tolerância 1e−9. Na região central
arquitetônica x240/y160/800×320, MAE RGB em escala 0–255: Catedral 0,0000013,
Palácio 0,0272 e Figueira 0,0443. Pixels com diferença acima de 3 níveis: 0%,
0,065% e 0,187%. Isso apoia a inspeção, não substitui aceite visual/arquitetônico.
Imagens não foram editadas. O decoder PNG já acompanha o Playwright instalado.

| Catedral antes | Catedral depois |
| --- | --- |
| ![Catedral anterior](issue-32/before-cathedral-balanced.png) | ![Catedral otimizada](issue-32/after-cathedral-balanced.png) |

| Palácio antes | Palácio depois |
| --- | --- |
| ![Palácio anterior](issue-32/before-palace-balanced.png) | ![Palácio otimizado](issue-32/after-palace-balanced.png) |

| Figueira antes | Figueira depois |
| --- | --- |
| ![Figueira anterior](issue-32/before-figueira-balanced.png) | ![Figueira otimizada](issue-32/after-figueira-balanced.png) |

Demais pares: [praça antes](issue-32/before-plaza-balanced.png)/[depois](issue-32/after-plaza-balanced.png),
[caminhada antes](issue-32/before-plaza-balanced-walk.png)/[depois](issue-32/after-plaza-balanced-walk.png).
Todos os perfis também têm PNGs com os nomes dos casos nos manifests.

[Vídeo real de 47,64 s](issue-32/gameplay.webm), Chromium 1280×800 DPR1,
Vite/StrictMode, codificado em VP9 960×600/25 fps. Demonstra caminhada/corrida,
mudança de LOD, órbita, os três marcos, perfis, referência e colisão/recuo.
[Dez eventos](issue-32/gameplay.json), sem erro JS/console. A gravação não é usada
como benchmark e contém recargas reais ao trocar de modo/preset. Não é render offline.

## Verificação

- TDD inicial: **5 falhas**, depois aprovação dos contratos do índice/broad phase.
  Mais 200 sweeps, 1.000 consultas aleatórias, equivalência real 10/60/144 Hz,
  transições/proteção dos marcos, atributos/bounds e descarte deduplicado.
- `npm run check`: lint, typecheck, **133 testes/22 arquivos**, assets e build
  aprovados. Fixtures que constroem o snapshot completo têm orçamento de 15 s;
  tempo de carga é medido separadamente, não inferido de timeout de teste.
- **Playwright completo: 27/27 aprovados em 6,9 minutos**, incluindo dois novos
  cenários de comparação/consultas e LOD/culling/perfis/rotas, além das regressões
  MapLibre, física a 10 Hz, fallback e recuperação.
- Navegação de retorno do MapLibre usa teclado: o aviso de estado existente pode
  sobrepor o link durante a transição. Essa parte da interface antiga não foi alterada.
- Recursos invisíveis/depth/compartilhados têm testes de descarte. Alternar perfil
  não recria renderer; alternar modo/rota inicia nova sessão com cleanup. Heap/esses
  testes não constituem prova de ausência universal de vazamento.

Limites: dissolução pode mostrar granulação fina; células ainda aumentam draw calls;
tempo de GPU não melhorou uniformemente; memória/carga variam e nenhum celular
físico foi medido. O DEM permanece grosseiro, sem ajuste artificial. Rosto e clipes
da #29 continuam os mesmos. Não há streaming, veículos ou conteúdo geográfico novo.

## Reproduzir

```powershell
npm run check
$env:PLAYWRIGHT_BROWSERS_PATH = "$env:TEMP/trevvos-gta-playwright"
npx playwright install chromium # apenas se faltar o binário local
npm run test:e2e
# App atual em 5173; worktree ed78863 em 5176, ambos via Vite:
$env:TREVVOS_BENCH_ROOT = 'C:\dev\PROJETOS\trevvos-gta-baseline32'
node scripts/benchmark-world.mjs http://127.0.0.1:5176 before
$env:TREVVOS_BENCH_ONLY = 'collision'
node scripts/benchmark-world.mjs http://127.0.0.1:5176 before-collision
Remove-Item Env:TREVVOS_BENCH_ONLY
Remove-Item Env:TREVVOS_BENCH_ROOT
node scripts/benchmark-world.mjs http://127.0.0.1:5173 after
node scripts/compare-world.mjs
node scripts/capture-optimization.mjs
```

Para criar a referência: `git worktree add --detach ../trevvos-gta-baseline32 ed78863`,
instalar/reutilizar as dependências e executar `npm run dev -- --port 5176 --strictPort`
nesse worktree. O harness exige módulos Vite, não o preview compilado. A captura
usa ffmpeg do Playwright deste ambiente ou `TREVVOS_FFMPEG` com executável local.
O caso de calibração pode ser isolado com `TREVVOS_BENCH_ONLY=plaza`.

Fontes/licenças anteriores permanecem: [geografia](../graphics-lab/sources.md),
[personagem](../graphics-lab/character-27.md). A [proposta de regiões](../graphics-lab/optimization-32.md#proposta-para-a-próxima-etapa-regiões)
é documentação para a próxima etapa, sem implementação de streaming. Sem merge
deste PR antes de novo aceite do PO.
