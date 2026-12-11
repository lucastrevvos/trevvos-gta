# Trevvos GTA

Aplicação React + TypeScript + Vite com um mapa geográfico real em tela inteira.
A [issue #2](https://github.com/lucastrevvos/trevvos-gta/issues/2) permite explorar
Florianópolis com MapLibre GL JS, ruas e lugares reais e navegação em 2D.

## Requisitos e instalação

- Node.js 24, versão 24.15.0 ou superior dentro da série 24 (`.nvmrc`).
- npm 11, incluído no Node.js 24. O projeto usa exclusivamente npm.
- Nenhuma credencial, variável de ambiente ou conta de serviço é necessária.
- Para o mapa: navegador com WebGL e conexão à internet para os dados cartográficos.

```sh
git clone https://github.com/lucastrevvos/trevvos-gta.git
cd trevvos-gta
npm ci
npm run dev
```

Abra o endereço informado pelo Vite, normalmente <http://127.0.0.1:5173>.
O servidor aceita apenas conexões locais por padrão. Encerre com `Ctrl+C`.
Se a porta estiver ocupada, o Vite informa a próxima porta disponível.

## Comandos

| Comando | Finalidade |
| --- | --- |
| `npm run dev` | Servidor local com atualização automática |
| `npm run lint` | ESLint para TypeScript, React Hooks e Fast Refresh; sem avisos |
| `npm run typecheck` | Verificação estrita do código e da configuração |
| `npm test` | Testes com Vitest, Testing Library e jsdom, sem modo interativo |
| `npm run test:watch` | Testes em modo de observação |
| `npm run test:e2e` | Testes locais no Chromium com Playwright e dados reais |
| `npm run build` | Typecheck e bundle de produção em `dist/` |
| `npm run preview` | Servir o build já gerado, normalmente na porta 4173 |
| `npm run check` | Lint, typecheck, testes e build, como na CI |
| `npm audit --audit-level=high` | Consultar vulnerabilidades das dependências |

Para validar uma instalação limpa, use `npm ci` e depois `npm run check`.
Os testes de DOM verificam a tela, os estados de carregamento, falhas e recuperação,
posição configurável e liberação de mapas, listeners e timers, inclusive em StrictMode.
A CI executa as mesmas verificações em PRs para `main` e em pushes para `main`,
com permissões somente de leitura e sem secrets.

## Estrutura e decisões

```text
src/
  main.tsx          # Entrada React e StrictMode
  app/             # Composição da aplicação, tela inicial, CSS e teste
  features/map/    # Tela do mapa, sessão MapLibre, configuração e estilo original
  test/setup.ts    # Matchers de DOM e limpeza entre testes
e2e/map.spec.ts    # Integração real com WebGL e OpenFreeMap
.github/workflows/ci.yml
AGENTS.md          # Regras permanentes para colaboradores e agentes
```

- Componentes funcionais, TypeScript estrito e CSS nativo, sem biblioteca visual.
- Módulos de domínio poderão entrar em `src/features/<dominio>/` quando uma issue
  exigir. Código compartilhado só deve ser extraído quando houver uso real.
- Vite e Vitest compartilham a configuração; os testes exercitam o componente no DOM.
- TypeScript permanece na série 6.0, compatível com o `typescript-eslint` adotado.
- `package-lock.json` versionado garante a instalação reproduzível com `npm ci`.
- Actions são fixadas por SHA, e o servidor de desenvolvimento usa loopback.
- A instância MapLibre pertence à sessão criada por um efeito React. Desmontagem,
  retry e mudança da posição inicial liberam a sessão anterior. Erros de tiles
  permanecem visíveis até uma nova tentativa, mesmo se um evento `load` for emitido.
- O worker do MapLibre é empacotado pelo Vite e servido localmente; não usa CDN de código.

## Mapa e configuração

O mapa preenche a viewport. O estilo original **Noite Atlântica** usa mar azul
profundo, áreas verdes discretas, ruas cinza e vias principais douradas. As camadas
são somente 2D; não há extrusões, relevo, personagens ou elementos de gameplay.

Altere `INITIAL_MAP_VIEW` e `INITIAL_LOCATION_NAME` em
[`src/features/map/mapConfig.ts`](src/features/map/mapConfig.ts) para configurar
o ponto inicial. Florianópolis usa longitude **-48.5482**, latitude **-27.5969**,
zoom **13.5** e direção **-18°**. O componente também aceita `initialView` e
`locationName`. Coordenadas representam a câmera virtual; nenhum GPS é solicitado.

- Mover: arrastar com mouse/toque ou usar as setas com o mapa em foco.
- Zoom: controles +/−, roda do mouse, gesto de pinça ou teclas +/−.
- Rotação: arrastar com botão direito, gesto de dois dedos ou Shift + ←/→.
- O botão da bússola restaura o norte. A posição, o zoom e a direção são exibidos.
- Falhas de rede/WebGL e ausência de resposta por 20 segundos exibem feedback
  com **Tentar novamente**, recriando o mapa. A atribuição continua visível.

## Fonte cartográfica e atribuição

O estilo é local, em `src/features/map/urbanStyle.ts`. Tiles vetoriais e glifos
vêm da instância pública do [OpenFreeMap](https://openfreemap.org/), usando o esquema
OpenMapTiles e dados do OpenStreetMap. O provedor permite uso gratuito sem chave
ou cadastro, inclusive em desenvolvimento. Consulte o
[guia oficial](https://openfreemap.org/quick_start/), os
[termos](https://openfreemap.org/tos/) e a
[política de privacidade](https://openfreemap.org/privacy/).

Mantemos **OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors**, com links
para as fontes e a [licença dos dados](https://www.openstreetmap.org/copyright),
sempre visíveis no rodapé, inclusive em falhas. Não remova ou oculte esse rodapé.
O controle automático de atribuição do MapLibre é desativado para evitar duplicidade.

O serviço público depende da rede e não oferece SLA. Não há download em massa,
pré-carregamento de regiões ou modo offline. Navegar envia requisições de tiles
da área virtual exibida e glifos ao provedor; o frontend não solicita a posição
física do usuário nem envia coordenadas de GPS. Nenhum serviço foi contratado.

## Testes em navegador real

```sh
npx playwright install chromium
npm run test:e2e
```

Playwright inicia o build e o preview em `127.0.0.1:5182`, testa o Chromium e encerra
o servidor. Verifica tiles reais, zoom, pan, rotação, ausência de solicitações de
GPS, recuperação após bloquear a rede, viewport mobile e feedback sem WebGL.
Screenshots e traces ficam em `test-results/` (ignorado pelo Git).

Esses testes são separados de `npm run check` porque exigem WebGL, um Chromium
instalado e disponibilidade do provedor externo. A CI padrão permanece determinística
com testes de DOM sem rede. A renderização real depende do suporte gráfico do ambiente.
O build pode avisar sobre o tamanho do bundle do MapLibre; esse aviso não é ocultado.

## Escopo e segurança

Esta etapa não implementa edifícios 3D, avatar, missões, autenticação, backend,
multiplayer ou IA. Esses recursos pertencem às demais issues do backlog.
Não há deploy ou serviço pago nesta etapa. A única integração externa de runtime
é o carregamento cartográfico público documentado acima.

Nunca versione credenciais. Arquivos `.env*` são ignorados; variáveis `VITE_*`
entram no bundle público e não podem conter segredos. Não envie dados de usuários
a serviços externos nem adicione serviços pagos sem autorização explícita.
GitHub Actions executará conforme a disponibilidade e os limites da conta;
este projeto não provisiona nem contrata recursos.

## Fluxo de contribuição

Consulte [AGENTS.md](AGENTS.md) antes de alterar o projeto. Trabalhe em uma branch
por issue, execute `npm run check` e abra um PR com `Closes #<numero>`.
O [quadro de desenvolvimento](https://github.com/users/lucastrevvos/projects/3/views/1)
usa Backlog → Ready → In Progress → Review → Testing → Done. A implementação
move o card para In Progress e a abertura do PR o move para Review; merge,
Testing e Done dependem do fluxo de revisão e aceite.
