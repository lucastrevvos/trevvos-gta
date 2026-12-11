# Trevvos GTA

Fundação de uma aplicação web React + TypeScript + Vite. Esta etapa entrega a tela
inicial, uma estrutura modular mínima e o fluxo de desenvolvimento e validação da
[issue #1](https://github.com/lucastrevvos/trevvos-gta/issues/1).

## Requisitos e instalação

- Node.js 24, versão 24.15.0 ou superior dentro da série 24 (`.nvmrc`).
- npm 11, incluído no Node.js 24. O projeto usa exclusivamente npm.
- Nenhuma credencial, variável de ambiente ou conta de serviço é necessária.

```sh
git clone https://github.com/lucastrevvos/trevvos-gta.git
cd trevvos-gta
# Após o merge do PR de fundação, este checkout não será mais necessário.
git checkout feat/1-project-foundation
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
| `npm run build` | Typecheck e bundle de produção em `dist/` |
| `npm run preview` | Servir o build já gerado, normalmente na porta 4173 |
| `npm run check` | Lint, typecheck, testes e build, como na CI |
| `npm audit --audit-level=high` | Consultar vulnerabilidades das dependências |

Para validar uma instalação limpa, use `npm ci` e depois `npm run check`.
O teste inicial verifica a renderização acessível da tela e o link para o backlog.
A CI executa as mesmas verificações em PRs para `main` e em pushes para `main`,
com permissões somente de leitura e sem secrets.

## Estrutura e decisões

```text
src/
  main.tsx          # Entrada React e StrictMode
  app/             # Composição da aplicação, tela inicial, CSS e teste
  test/setup.ts    # Matchers de DOM e limpeza entre testes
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

## Escopo e segurança

Esta fundação não implementa mapa, avatar, missões, autenticação, backend,
multiplayer ou IA. Esses recursos pertencem às demais issues do backlog.
Não há deploy, serviço pago ou integração externa de runtime nesta etapa;
a página apenas oferece um link para as issues no GitHub.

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
