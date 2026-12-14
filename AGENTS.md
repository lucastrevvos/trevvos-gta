# Instruções permanentes

Estas instruções se aplicam a todo o repositório. Leia integralmente a issue e seus
critérios de aceite antes de editar. Entregue somente o escopo autorizado; não
avance para outra issue, não faça merge e não contrate serviços pagos sem pedido
explícito do mantenedor.

## Direção do produto e Graphics Lab

- Playtest #017 aceitou #48 tecnicamente com ressalvas (8/15, imersão 4/10),
  sem aprovação da qualidade visual. L4.2 congela expansão: estudar pequenos
  trechos reais antes de modelar. Inventário em `docs/graphics-lab/praca-xv/`,
  reproduzido por `asset:inventory:check`; lacunas não recebem posições inventadas.
  A #51 limita implementação aos três equipamentos registrados em `equipment.ts`.
  Demais itens ficam inventariados, sem modelagem nesta entrega. Fotos servem à
  observação, com links/data/confiança; não viram texturas/assets sem licença.
  Estado histórico não confirma aparência/operação atual. Não reproduzir pessoas,
  interiores/rotinas de polícia, marcas oficiais ou alegar parceria comercial.
  Substitua o visual por ID antes da construção genérica, preservando owners,
  footprints/colisores e materiais compartilhados. Ajustes de assentamento são
  locais ao modelo, nunca alterações do DEM. Não repetir o percurso integral de
  22 min quando streaming/física não mudarem; escolha regressões pertinentes.

- O produto é um jogo geográfico de exploração urbana. O antigo gerenciador de
  afazeres foi abandonado; não executar a antiga #7 nem inferir aprovação do backlog
  antigo. Preserve issues até reorganização explícita.
- `/` preserva a prova de conceito MapLibre homologada (#1–#6). `/graphics-lab`
  usa Three.js independente, direção principal aprovada pelo PO no Playtest #006
  (14/14, nota gráfica 7/10). Preserve a referência MapLibre; essa aprovação não
  autoriza removê-la. A #34 autoriza Praça XV–Largo da Alfândega–Mercado Público;
  a #48 acrescenta somente o piloto pedonal da #46 até a orla norte. Não expandir
  a cidade por iniciativa própria.
- Refinamento urbano preserva IDs/footprints/âncoras e separa alturas tagueadas
  de estimativas visuais. Fotografias de referência não viram assets/texturas sem
  licença. Geometria e texturas originais têm procedência/aviso próprio.
- Compare visuais com `scripts/capture-praca-xv.mjs` e os presets versionados em
  `referenceViews.ts`: posição, câmera, viewport/DPR, sol e perfil iguais. Grave
  manifests e mantenha a versão anterior disponível durante a comparação.
- Detalhes estáticos são agrupados por material; não trocar geografia por caixas
  ou multiplicar meshes por ornamento. Colisores devem acompanhar novos obstáculos
  baixos (raízes/cercamento/apoios), sem ampliar arbitrariamente footprints.
- `features/graphics-lab/`: geografia/validação, coordenadas métricas bidirecionais,
  geração do mundo, assets/materiais, física, input/player, câmera, loop e HUD.
  Mantenha responsabilidades separadas. O streaming delimitado da #34 usa
  `regionData`, `streaming`, `streamedWorld` e `regionResources`; não antecipar
  uma engine genérica, backend ou streaming da cidade inteira.
- Toda rua/footprint/ponto deve conservar origem geográfica e ID. Não invente
  cidade genérica. Diferencie na interface/documentação dados reais, estimativas e
  aparência artística. Assets substituíveis preservam âncora, unidades e orientação.
- Dados em `public/data/graphics-lab/` são snapshot delimitado, com proveniência,
  licença, bbox e hashes. Não publicar metadados de contribuidores/contatos nem
  incorporar dados cuja licença comercial/armazenamento/redistribuição não foi
  estabelecida. Acesso público não equivale automaticamente a licença aberta.
- Preserve ODbL/atribuição da base OSM e direitos dos provedores DEM separadamente
  dos assets originais MIT. Atualização geográfica é explícita pelo importador;
  nenhum download em massa/runtime é necessário para o Lab.
- Conversão usa origem local WGS84 aproximada, X leste/Y cima/−Z norte. Documente
  limites de extensão e referência vertical; não prometa precisão cadastral.
- Recursos compartilhados do avatar ficam em `src/shared/`, apenas por reuso real.
  Teste que a prova MapLibre continua funcionando ao alterar esses recursos.
- O humano do Lab é tevy Casual Walker v1 CC0 (modelo/texturas/idle/walk); corrida
  original MIT e calibração são reproduzidas por `scripts/avatar/prepare-run.mjs`.
  Preserve SHA/proveniência/licenças separados. Uso em renders não garante direito
  de publicar arquivos-fonte de outros modelos. Não presumir CC0 de packs por fama.
- `characterVisual.ts` só consome movimento: não possui simulação/input/colisões.
  Mixer/stride/direção visual não podem duplicar root motion. Mantenha o original
  como comparação/fallback e MapLibre independente. Não antecipar customizador/veículos.
- Física do Lab: `PLAYER_CONFIG` documenta unidades/limites; integra a 120 Hz com
  acumulador, sweeps contínuos e velocidade/distância efetivas. Não voltar a limitar
  todo frame a 50 ms (reduz velocidade em baixo FPS). Intervalos acima de 250 ms,
  blur e aba oculta limpam impulso/atraso. Preservar parada segura e descarte.
- Desenvolva regras físicas com TDD. Teste 10/30/60/144 Hz, reversão, frenagem,
  paredes finas/cantos/tangentes, rampas/degraus, gravidade e trajetos no snapshot
  real. Gradiente DEM e offsets dos pisos são distintos: não editar relevo para
  contornar falhas. As limitações 2,5D e decisão sobre Rapier estão em
  `docs/graphics-lab/locomotion-30.md`; não presumir suporte a plataformas/veículos.
- Meça CPU da simulação separadamente de animação/câmera/render, com média/p95,
  hardware/backend/perfil e resolução. Snapshots React continuam limitados a 4 Hz.
  Rosto e clipes da #27 têm ressalvas do Playtest #008, registradas na #29; não
  apresentar a dívida artística como resolvida por melhorias físicas.
- Índices estáticos devem preservar a ordem exaustiva, fronteiras inclusivas e
  entradas originais, deduplicando só referências da mesma entrada entre células.
  Reconsulte o volume varrido expandido pelo raio em cada slide; valide com TDD,
  consultas aleatórias e estado completo no snapshot real. Nunca usar LOD visual
  como geometria física nem modificar DEM para simplificar consultas.
- Partições visuais usam bounds dos vértices/instâncias reais. Não desative um
  caster só por estar fora da câmera principal. Preserve os três marcos e cores/
  matrizes originais. Transições têm histerese e máscara estável no mundo, incluindo
  profundidade; materiais de fade são privados, e níveis estáveis reutilizam fontes.
  Materiais privados/depth invisíveis também entram no descarte do mundo.
- Compare com o baseline homologado antes de otimizar, usando `benchmark-world.mjs`
  e presets/replay fixos. Registre CPU de submissão, GPU disponível/disjoint,
  candidatos, memória, carga e custos de draw calls, além de triângulos/FPS. Não
  rode captura, testes pesados e benchmark ao mesmo tempo. Veja o plano de regiões
  em `docs/graphics-lab/optimization-32.md` e a implementação G6 em
  `docs/graphics-lab/streaming-34.md`.
- Regiões G6 têm 256 m, células visuais de 64 m e índices de 16 m. O catálogo
  contém apenas metadados; não importar o source completo nem todas as regiões
  no runtime. Fetch é assíncrono (2), construção incremental serializada (1),
  residência máxima 6 e buffers/dados retidos estimados até 64 MiB.
- Ative/desative leases regionais apenas em `commit()` antes da atualização física.
  Nunca retire suporte do jogador. Regiões indisponíveis geram colisores de guarda
  conservadores em todos os sweeps/slides; retry não teleporta nem altera o DEM.
- Footprints completos/IDs canônicos entram nos halos físicos; colisores duplicados
  por referência são deduplicados por ID. Só a região do centro da entidade desenha
  prédios/árvores; pisos/ruas são recortados geometricamente na grade. Não derivar
  física de LOD nem deslocar objetos para caberem em uma região.
- A origem geográfica original é preservada. A projeção afim foi comparada com
  ECEF/ENU no recorte; o catálogo rejeita expansão além de 1.500 m por eixo.
  Reprojetar/revalidar antes de ir além. Grade DEM de 4 m é reamostragem de uma
  fonte grosseira, não uma alegação de precisão de 4 m. Preserve amostras/halos.
- L4.0 (#46) preparou o piloto, sem ativá-lo. L4.1 (#48) materializa apenas suas
  22 células em `coastal/`; preserve `regions/` com as 12 anteriores (`coast=off`)
  e o recorte estático. Consulte `district-46.md` e `coast-48.md` antes de alterar.
  `runtimeEnabled` só pode mudar após percurso real de ida/volta com teclado/mouse.
  Guarde água, desconhecido, contorno, lacunas e regiões não prontas em todos os
  sweeps, incluindo bicicleta/NPCs. Fallback de altura vizinha não é suporte.
  Não feche costa com segmentos inventados nem altere DEM para fabricar terra.
  Bordas de domínio são cortes computacionais, sem alegação de costa nova.
  Travessias respeitam nós OSM compartilhados e mesmo nível; não criar conexões
  por snap. Passeio final `bicycle=no`, ciclovia `foot=no`: não anunciar rota
  ciclável sem validação separada. Larguras de gameplay não são levantamento.
  A auditoria passa em 1 m horizontal; não mede acurácia OSM/DEM. O controle da
  ponte excede a guarda de 1.500 m, que permanece inalterada.
  `test:geography`, `asset:district:check` e `asset:coast:check` verificam topologia,
  direitos, hashes, ownership e grades pinadas/halos sem reamostragem silenciosa.
  Água visual não oferece apoio; seu datum é nominal. Material/malha marítimos
  são compartilhados pela sessão; meça-os separadamente dos seis leases/64 MiB.
  Áudio costeiro usa slot existente, fade e apoio costeiro residente, preservando
  nove sons homologados e o limite de 7 loops + 2 impactos. Sem natação/marés reais.
- Playtest #015 aceitou #43 com ressalvas (8/15, 5/10): passos aprovados;
  aparência/animações/comportamento dos NPCs permanecem dívida na #45. #29 e #36
  também permanecem em Backlog. Não tratar essa aceitação como aprovação visual integral.
- Paleta/texturas são emprestadas às regiões; libere só buffers, instâncias e
  materiais privados ao descarregar. O pool libera mapas ao encerrar a sessão.
  Aborts/respostas tardias não podem reativar leases. Teste repetição/falha/retry,
  fronteiras, integridade e descarte; não alegar ausência universal de leaks.
- `python scripts/geography/prepare_regions.py --check` reproduz os arquivos
  regionais a partir do source sanitizado versionado. Aquisição é explícita/offline,
  não publicar XML com metadados de contribuidores nem pedir OSM em gameplay.
- Percursos de homologação devem usar teclado/mouse e retornar sem reload/preset/
  teleporte. Registre long tasks/carga de regiões além de médias/p95: streaming
  ainda pode causar hitches de compilação inicial; não esconder esses eventos.
- Ao alterar rig/clipes, rode `asset:human:check`, teste apoio dos pés em plano,
  blending, giro/blur/abort, fallback e descarte de Skeleton/bone texture. Decoders
  em `public/vendor/` são upstream sem edição, com avisos de licença.
- Cada sessão Lab possui seu contexto. Libere aborts, RAF/input/listeners,
  ResizeObserver, geometrias, instâncias, linhas, materiais e texturas. Perda de
  contexto/falha não pode rearmar loop com foco. Respostas tardias são descartadas.
  `forceContextLoss` só pode atingir o contexto próprio do Lab, nunca o MapLibre.
- Benchmarks devem registrar hardware, backend efetivo (GPU vs SwiftShader),
  resolução/DPR, perfis, carga, frame time/FPS, calls/triângulos e memória mensurável.
  CPU render não é tempo de GPU; heap não é VRAM. Não transformar 60 FPS em garantia.
- Playwright do Lab usa D3D11 em Windows para medir GPU real, sem impor flags ao
  aplicativo. `TREVVOS_SOFTWARE=1` mantém backend padrão para investigação de fallback.
  Rode também a regressão MapLibre; screenshots/vídeos devem ser da aplicação real.
- Não antecipar missões, economia, KM One, veículos controláveis, multiplayer,
  Instagram, clima real, backend ou cidade inteira nesta fase.
- Exceção autorizada na #37: apenas bicicleta jogável. `mobility.ts` cuida das
  transições; `bicycle.ts` simula a 120 Hz; `bicycleVisual.ts`/`cyclingPose.ts`
  apresentam bicicleta/rig. Entrada continua em `input.ts`. Não criar framework
  genérico nem antecipar patinete/carro. Preserve velocidades/clipes do pedestre.
- Montagem exige proximidade e caminho livre; desmontagem freia antes de procurar
  apoio lateral seguro. Bicicleta estacionada permanece como objeto da sessão,
  com colisor conservador consultado por proximidade. Sweeps recebem raio explícito
  para bicicleta e mantêm 0,32 m por padrão no pedestre; terreno/guardas de streaming
  usam o envelope inteiro. Rodas/pedais consomem distância efetiva, nunca root motion.
- #35 foi homologado com ressalvas (Playtest #011, 15/15, nota 6/10). O Mercado
  parcialmente encoberto fica explicitamente adiado na #36/Backlog. Não investigar
  nem corrigir esse assentamento na entrega da bicicleta; #29 também segue Backlog.

## Desenvolvimento

- Living City Lab L1 (#39) prioriza imersão no recorte existente. Patinete e carro
  controlável foram adiados; pedestres são limitados à #43 e tráfego segue adiado.
- L3 (#43): `pedestrianGraph.ts` deriva circulação apenas de dados residentes;
  caminhos OSM, grid de áreas públicas pavimentadas e conexões estimadas têm
  proveniência explícita. Não inferir calçada de todo asfalto, nem atravessar
  footprints/guardas de regiões. Validar suporte e sweeps também durante movimento.
- `pedestrians.ts` é simulação determinística sem React/Three: 20 Hz, decisões
  limitadas, vizinhança em células de 3 m, até 24 agentes. Jogador/bicicleta continuam
  a 120 Hz; NPCs cedem sem empurrar o jogador. Não antecipar engine de multidão,
  navmesh da cidade, LLM, diálogos, tráfego ou identidade persistente.
- `pedestrianSession.ts` integra grafo incremental, ambiente/streaming e controles;
  `pedestrianVisual.ts` usa humanoide original MIT em batches instanciados, recursos
  compartilhados e animação procedural. Não criar mixer/contexto/RAF por NPC.
  Preserve casters fora da câmera principal, fade de entrada/saída e descarte
  idempotente, incluindo materiais de profundidade e respostas tardias do loader.
- Densidade climática é estilizada; proteja agentes próximos/visíveis de churn.
  Não ampliar orçamento regional para manter NPCs distantes. Compare off/on com
  mesmo replay/câmera/perfil e registre CPU simulação/animação/preparação e GPU válida.
- Passos L3 são impactos amortecidos, sem oscilador metálico/ruído agudo; demais
  seis sons da L2 permanecem idênticos. Cadência usa distância efetiva. Manifesto
  sonoro mantém seu caminho e é atualizado com hashes/tamanhos. Escuta humana é
  obrigatória; comparação em `scripts/compare-steps.mjs`, sem normalizar loudness.
  Distinção sonora regional segue pendente para L5; #29/#36 permanecem Backlog.
- L2 (#41) autoriza somente paisagem sonora local. `soundModel.ts` contém regras
  puras; `soundAssets.ts` sintetiza PCM original; `soundscape.ts` possui um contexto
  Web Audio por sessão, criado/resumido apenas por ativação explícita. Não consultar
  APIs nem importar gravações sem licença comercial/modificação/redistribuição.
- Listener segue posição/orientação reais da câmera. Âncoras vêm apenas de
  `world.places` residentes; fade/stop ao retirar regiões. Máximo 7 loops + 2 impactos,
  buffers compartilhados; passos usam distância efetiva e nunca intenção de entrada.
  Controles não recriam mundo/veículo. Suspenda no blur/mute e libere contexto,
  nós/listeners/timers no encerramento/context loss, inclusive resume pendente.
- Valide regras com TDD/fake e saída nativa com Playwright. RMS/estado não comprovam
  qualidade auditiva: escuta humana faz parte da homologação. Manifesto original
  em `docs/graphics-lab/sound-assets-41.json`; `asset:sound:check` valida PCM/tamanhos.
  CPU JS medida não inclui thread DSP. Não acrescentar oclusão/reverb/framework
  preventivamente; #29/#36 continuam Backlog.
- `environment.ts` é estado/regras locais, sem React/Three/Date/APIs meteorológicas.
  `environmentVisual.ts` apresenta céu/luzes/chuva; mudanças usam comandos da sessão,
  preservando mundo, jogador e bicicleta. TDD cobre delta, pausa, wrap e transições.
- Ambiente padrão: 14h, 60 segundos virtuais/s (dia em 24 min ativos). Use
  `?clock=paused&hour=14&weather=clear` para testes; `environment=reference` preserva
  luz fixa. Compare horários com câmera/perfil iguais, sem testes e benchmarks juntos.
- Chuva reutiliza um buffer de até 512 gotas; luzes locais 0/1/2 por perfil,
  sem sombras próprias. Materiais emprestados/LOD acompanham ambiente sem recriar
  texturas; descarte ambiental não libera o palette regional. #29/#36 seguem Backlog.

- Use Node.js 24 (mínimo 24.15.0), npm 11 e o `package-lock.json` versionado.
- Instale com `npm ci`; alterações intencionais de dependências usam `npm install`
  e incluem a atualização do lockfile. Evite dependências sem necessidade concreta.
- Execute `npm run dev` e use o endereço impresso pelo Vite. Não exponha o servidor
  à rede por padrão. Use UTF-8, LF e indentação de dois espaços.
- Mantenha TypeScript estrito, componentes funcionais e HTML semântico. Preserve
  navegação por teclado, foco visível e nomes acessíveis. Não use `any`, supressões
  de lint/typecheck ou HTML bruto para contornar problemas.

## Arquitetura

- `src/main.tsx`: inicialização do React, estilos globais e StrictMode.
- `src/app/`: composição da aplicação e elementos que existem no nível da aplicação.
- Novas capacidades devem nascer em `src/features/<dominio>/` apenas quando
  exigidas pela issue; mantenha componentes, lógica e testes próximos ao domínio.
- Extraia utilitários ou componentes compartilhados apenas quando houver reuso.
  Evite abstrações preventivas, dependências circulares e imports internos entre
  features; a composição entre domínios pertence à camada de aplicação.
- Separe acesso a dados de apresentação. Não antecipe novas capacidades como
  backend, autenticação ou 3D fora do escopo da issue ativa.
- `src/features/map/` contém a visualização 2D e o experimento 3D. Mantenha o estilo e a configuração
  separados da sessão MapLibre. Cada sessão deve remover mapa, listeners e timers
  ao desmontar, tentar novamente ou mudar de configuração, inclusive em StrictMode.
- Preserve 2D como padrão e a alternância sem recriar o mapa. Alturas do provedor
  podem ser aproximações; identifique incerteza e estimativas locais. Não invente
  footprints. Relevo é opcional, com atribuição, exagero 1× e fallback para base plana.
- `features/map/character/` possui estado, entrada, simulação métrica e apresentação do personagem. Reutilize o canvas/contexto
  do MapLibre e profundidade 3D; nunca limpe seus buffers nem use forceContextLoss.
  Agende RAF de movimento apenas durante entrada ativa; idle não exige loop de animação.
  A câmera pode concluir uma transição amortecida finita, cancelando RAF ao estabilizar/perder foco.
  Elevação vem da posição do
  personagem; aguarde dados ou mantenha a base plana coerente com o mapa.
- O GLB original e sua licença ficam em `public/models/`; o gerador é
  `scripts/generate-character.mjs`. Preserve procedência/licença e escala métrica.
  Novos assets exigem comprovação de origem compatível e teste de limites/recursos.
- Registre decisões e limitações no README ou em documentação curta no próprio PR.

## Testes e verificações

- Antes de abrir ou atualizar um PR, execute `npm ci` se dependências mudaram,
  seguido de `npm run check` (lint, typecheck, Vitest, GLB reproduzível e build). Não publique como
  aprovado um comando que não executou; informe bloqueios e resultados reais.
- Adicione testes proporcionais ao risco, focados no comportamento observável.
  Use Vitest e Testing Library com consultas por papel/nome; evite testes que
  apenas espelham a implementação ou snapshots sem valor funcional.
- Coloque testes ao lado do código (`*.test.ts`/`*.test.tsx`). O setup compartilhado
  está em `src/test/setup.ts`; isole estado e limpe efeitos entre testes.
- Para alterações de UI, valide também o fluxo no navegador, quando disponível,
  e reporte se só foi possível verificar DOM simulado ou respostas HTTP.
- Para o mapa, use `npm run test:e2e` após instalar Chromium com
  `npx playwright install chromium`. Os testes reais exigem WebGL e rede; ficam
  separados da CI padrão. Não substitua testes de ciclo de vida por screenshots.
- Ao alterar 3D, teste câmera, alturas/bases, cobertura ausente, falhas do DEM e
  retorno ao 2D. Capture perspectivas e registre condições/limitações de desempenho;
  emulação móvel e intervalos rAF não são medição de GPU nem teste de celular físico.
- Para o personagem, valide GLB, altura/orientação, compartilhamento de profundidade,
  descarte deduplicado e respostas tardias/abortadas. Remover personagem não pode
  destruir o contexto do mapa. Movimento deve normalizar diagonais, limitar delta,
  respeitar limites em metros/coordenadas, parar em blur/aba oculta e liberar entrada/RAF.
  Teste a devolução do teclado ao mapa e a alternância livre/acompanhamento sem recriar o mapa.
  HUD/minimapa ficam em `features/map/hud/`: reutilize vias carregadas, sem segundo renderer
  nem fetch cartográfico próprio; limite geometria/consultas e preserve atribuição.
  O limite de exploração é temporário do protótipo, não regra final nem colisão física.
  Não antecipe sistema de missões, colisões completas ou personalização.
- A CI deve manter paridade com `npm run check`, executar em PRs para `main`, usar
  `npm ci` e falhar se qualquer verificação falhar. Não ignore erros de CI.

## Segurança e custos

- Nunca adicione segredos, tokens, dados pessoais ou credenciais em código, logs,
  commits, issues ou PRs. `.env*` permanece ignorado; exemplos contêm só placeholders.
- `VITE_*` é público no navegador. Credenciais de servidor nunca pertencem ao
  frontend. Não introduza dependência de credenciais para executar esta base.
- Não configure serviços pagos, assinaturas, deploy ou coleta de dados sem
  autorização explícita. Não exponha o servidor local à rede sem necessidade.
- Preserve a atribuição cartográfica visível, os links de licença e os termos do
  provedor. Não solicite GPS automaticamente nem introduza prefetch/offline em massa.
- Revise dependências e `npm audit --audit-level=high` ao alterá-las; não aplique
  `npm audit fix --force` sem avaliar compatibilidade. Documente vulnerabilidades
  não resolvidas, caso existam.
- Na CI, mantenha permissões mínimas, Actions fixadas por SHA e checkout sem
  persistir credenciais. Não execute código de PR com `pull_request_target`.

## Git e GitHub Projects

- Repositório: `lucastrevvos/trevvos-gta`.
- Quadro: https://github.com/users/lucastrevvos/projects/3/views/1
- Projeto: `PVT_kwHODB_5VM4BvfI8`; campo Status: `PVTSSF_lAHODB_5VM4BvfI8zhtfKV4`.
  Consulte o projeto para confirmar IDs/opções antes de atualizar; não suponha que
  esses identificadores continuarão iguais após uma reconfiguração.
- Estados: Backlog → Ready → In Progress → Review → Testing → Done.
- Reutilize as issues existentes. Não recrie backlog nem altere cards de outras
  issues. Antes de codificar, mova somente a issue atribuída para In Progress.
- Use GitHub CLI (`gh issue view`, `gh project item-edit`, `gh pr create` e
  `gh pr checks`). Se faltar acesso, explique o bloqueio; não copie tokens para
  arquivos do projeto. Nunca versione credenciais de automação.
- Crie uma branch a partir da `main` atualizada: `feat/<numero>-<descricao>` ou
  `fix/<numero>-<descricao>`. Não faça commits diretos em `main`; o commit inicial
  de bootstrap com README já foi feito e não deve ser repetido.
- Faça commits focados e abra PR para `main` com problema, solução, validação,
  limitações relevantes e `Closes #<numero>`. Evite incluir mudanças não relacionadas.
- Depois de abrir o PR, mova a issue para Review e acompanhe as verificações.
  Corrija falhas antes de concluir a entrega. Referenciar `Closes` não autoriza
  fechar a issue manualmente, fazer merge ou movê-la para Done.
- Testing e Done dependem de revisão/aceite. Não faça merge, não feche a issue,
  não altere permissões e não inicie a próxima issue sem autorização.
