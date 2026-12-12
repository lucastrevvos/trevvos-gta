# Instruções permanentes

Estas instruções se aplicam a todo o repositório. Leia integralmente a issue e seus
critérios de aceite antes de editar. Entregue somente o escopo autorizado; não
avance para outra issue, não faça merge e não contrate serviços pagos sem pedido
explícito do mantenedor.

## Desenvolvimento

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
