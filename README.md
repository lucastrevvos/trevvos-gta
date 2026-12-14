# Trevvos GTA

Jogo experimental de exploração urbana baseado em geografia real, inicialmente
Florianópolis, com React + TypeScript + Vite. O antigo escopo de afazeres foi
abandonado. A prioridade atual é validar gráficos, fidelidade geográfica e jogabilidade.

A [issue #23](https://github.com/lucastrevvos/trevvos-gta/issues/23) acrescenta o
**Graphics Lab**: um recorte real da Praça XV e arredores renderizado diretamente
em Three.js, com câmera independente, caminhada/corrida e colisões básicas.
A prova de conceito MapLibre das issues #1–#6 permanece disponível e homologada.
O Playtest #006 homologou a base (14/14, nota gráfica 7/10) e aprovou Three.js
como renderizador principal para evolução do produto. A referência MapLibre é preservada.

A [issue #25](https://github.com/lucastrevvos/trevvos-gta/issues/25) refina Catedral,
Palácio Cruz e Sousa, Velha Figueira e detalhes do entorno no mesmo recorte.
Os modelos são originais, orientados por fotografias reais; não são levantamento
arquitetônico. Veja [fontes e decisões](docs/graphics-lab/refinement-25.md) e
[comparações, medições e homologação](docs/playtests/issue-25.md).

## Graphics Lab

**L4.2.1 / #51 — Praça XV em pequenos trechos:** inventário georreferenciado e
estudos autorais do exterior do posto PM, Banca Praça XV e floricultura. Use os
três pontos de observação em **Laboratório e fontes** para inspecionar em escala
humana. A referência do posto é histórica (2018); dimensões verticais e partes
ocultas não são levantamento. A associação Florabel/Velha Figueira é provável.
[Inventário, referências reais, mapa, antes/depois e limites](docs/graphics-lab/praca-xv-51.md).
O Playtest #017 aceitou a #48 tecnicamente (8/15, imersão 4/10), com qualidade
visual considerada insuficiente. A expansão está congelada; mar e corredor são
preservados, com refinamento costeiro adiado na #50. #29/#36/#45 seguem Backlog.

**L4.1 / #48 — mar e corredor piloto:** máscara costeira real, recorte de terra,
guardas físicas para água/lacunas e mar animado acompanham os dados preparados
na [L4.0](docs/graphics-lab/district-46.md). O plano conecta Praça XV à orla norte
próxima à Praça Esteves Júnior, via Vidal Ramos, Osmar Cunha e Othon Gama d'Eça:
**1,61 km no grafo OSM**, somente 22 células no catálogo, seis residentes.
Consulte [ativação, percurso validado, limitações, capturas e desempenho](docs/graphics-lab/coast-48.md).
O passeio final proíbe bicicletas; a ciclovia adjacente proíbe pedestres.
**Não há nova rota ciclável homologada**: estacione em trecho permitido e siga
a pé. Mar sem natação, marés reais ou simulação oceânica. Em **Mar e orla**,
reduza as ondulações; ative o áudio para ouvir a água conforme a proximidade.
`?coast=off` preserva o catálogo anterior Praça XV–Alfândega–Mercado.
O Playtest #015 aceitou a #43 com ressalvas (8/15, imersão 5/10); os novos passos
foram aprovados e o refinamento dos NPCs permanece na #45, em Backlog.

**Living City Lab / L1 (#39):** relógio virtual de 24h, céu/luz solar e noturna,
postes emissivos, céu limpo/nublado/chuva e piso molhado simplificado, simulados
localmente. Em **Laboratório e fontes**, ajuste horário/presets, velocidade,
pausa e clima. As mudanças preservam a sessão, a posição e a bicicleta.
[Controles, custos e evidências](docs/playtests/issue-39.md).

G7.1 / #37 acrescenta uma **bicicleta experimental gratuita** junto ao início da
Praça XV. Pare perto dela e use **E** para montar. **W/↑** pedala, **S/↓** freia,
**A/D ou ←/→** dirige; **Shift+S/↓** recua lentamente para manobrar;
**E** freia e desmonta quando houver espaço seguro.
A bicicleta permanece estacionada e a caminhada continua disponível. HUD mostra
modalidade e km/h; mouse/roda continuam inspecionando a cena. Velocidade inicial
máxima: 6 m/s (21,6 km/h), parametrizada em `bicycle.ts`.
[Relatório, vídeo e homologação](docs/playtests/issue-37.md). O assentamento do
Mercado (#36) e rosto/caminhada (#29) permanecem adiados em Backlog.

No **Living City Lab L2 (#41)**, abra **Laboratório e fontes → Paisagem sonora →
Ativar áudio**. Volume geral, ambiente, locomoção e mute são independentes; o som
pausa ao sair da janela. Vento, pássaros, ruído urbano distante, noite e chuva
acompanham as condições simuladas e os pontos residentes. Passos/rolagem seguem
o deslocamento efetivo. São sons procedurais originais, sem gravações reais de
Florianópolis, vozes, tráfego funcional ou serviços externos.
Veja [homologação, vídeo com áudio, custos e limitações](docs/playtests/issue-41.md).

O **Living City Lab L3 (#43)** acrescenta pedestres com destinos públicos, caminhada,
pausas e variações de aparência. Em **Laboratório e fontes → Vida na praça**, use
**Habilitar pedestres** e **Densidade dos pedestres**, sem reiniciar a sessão.
O perfil equilibrado começa com alvo de 16 agentes; noite/chuva reduzem a atividade
gradualmente. Aguarde cerca de 15 segundos para a população inicial se formar.
NPCs usam caminhos OSM e circulação estimada dentro de áreas públicas pavimentadas,
respeitando edifícios e regiões disponíveis. O humanoide instanciado é original MIT;
o jogador e seus clipes permanecem preservados. Os passos foram substituídos por
impactos mais curtos e amortecidos, mantendo sincronização e os demais sons.
[Roteiro, comparação auditiva, vídeo e medições](docs/playtests/issue-43.md).

A [issue #27](https://github.com/lucastrevvos/trevvos-gta/issues/27) acrescenta
um humano articulado com moletom/jeans/tênis, skinning e AnimationMixer. Modelo,
texturas e idle/walk são tevy CC0; a corrida é original MIT e reproduzível.
O GLB original continua disponível como fallback e na prova MapLibre.
Veja [fontes e arquitetura](docs/graphics-lab/character-27.md) e
[comparações, vídeo e benchmarks](docs/playtests/issue-27.md).

O Playtest #008 aceitou a #27 com ressalvas (13/14, nota 7/10); rosto e caminhada
seguem como dívida na #29. A [issue #30](https://github.com/lucastrevvos/trevvos-gta/issues/30)
adiciona aceleração/frenagem, inércia, colisão contínua com deslizamento, contato
com rampas/meios-fios e gravidade em quedas. Soltar uma tecla freia gradualmente;
Esc/perda de foco interrompem imediatamente. Velocidades máximas continuam em
1,5/4,5 m/s. Veja [parâmetros e decisão cinemática versus Rapier](docs/graphics-lab/locomotion-30.md)
e [roteiro, vídeo real e desempenho](docs/playtests/issue-30.md).

A [issue #32](https://github.com/lucastrevvos/trevvos-gta/issues/32) indexa consultas
físicas/superfícies e particiona batches visuais, com LOD distante e transições.
Os três marcos mantêm seus modelos completos; colisores não dependem do LOD.
Em **Modo de comparação gráfica**, é possível usar a referência com detalhes
completos e consulta exaustiva. A troca reinicia a exploração no preset.
Veja [decisões e proposta de regiões](docs/graphics-lab/optimization-32.md) e
[baseline, comparação, custos e vídeo](docs/playtests/issue-32.md).

Depois de `npm ci` e `npm run dev`, abra <http://127.0.0.1:5173/graphics-lab>.
O G6 ([issue #34](https://github.com/lucastrevvos/trevvos-gta/issues/34)) conecta
Praça XV, Largo da Alfândega e Mercado Público com **streaming real de regiões**.
O catálogo serve arquivos locais de células de 256 m sob demanda; no máximo
6 regiões ficam residentes. Pré-carregamento, cancelamento, descarte e retry
preservam terreno/colisões a 120 Hz. Uma região indisponível fica temporariamente
bloqueada, sem teletransporte. Consulte os estados e **Tentar regiões novamente**
em **Laboratório e fontes**.

A geografia continua OSM/ODbL, com footprints/IDs reais e DEM público. Alfândega e
Mercado têm interpretações procedurais originais; alturas sem tags e detalhes
arquitetônicos são estimados, sem promessa de fachadas/interiores exatos.
[Arquitetura, fontes, pipeline e limites](docs/graphics-lab/streaming-34.md) ·
[homologação, capturas, percurso contínuo e desempenho](docs/playtests/issue-34.md).
`/graphics-lab?streaming=off` preserva o recorte estático anterior para comparação.
O modo **Referência** no recorte novo continua regional, com detalhes completos
e consultas exaustivas dentro de cada região residente.

Na página principal, **Abrir Graphics Lab** oferece o mesmo acesso. O link
**Comparar com MapLibre** retorna à prova de conceito em `/`.

- Clique em **Explorar cenário** ou no canvas. WASD/setas caminham; **Shift** corre.
- Arraste com mouse para orbitar, use a roda para ajustar a distância e Esc para parar.
- Colisões usam footprints e obstáculos; o solo vem do DEM e pavimentação aproximada.
- **Laboratório e fontes** permite escolher qualidade, estudar iluminação e consultar
  FPS, frame time, draw calls, triângulos, carga, memória disponível e coordenadas.
  O diagnóstico também mostra custo CPU da física, apoio, inclinação e distância
  efetivamente percorrida. Não há alteração artificial do DEM para facilitar caminhada.
- **Ponto de observação** oferece vistas fixas dos três marcos para inspeção e
  comparação reproduzível; a caminhada normal continua disponível em cada ponto.
- **Personagem de comparação** alterna humano/original e reinicia a sessão.
  Falha do humano/texturas ativa o original com aviso e opção de tentar novamente.
- O minimapa mostra vias/pontos OSM sem outro renderer. A borda é temporária e
  identificada como recorte de teste, sem virar regra definitiva do produto.

Geografia local: extrato OSM e grade de elevação pública versionados, sem backend,
chave ou requisição externa de geografia no Lab. Alturas sem dados, fachadas,
telhados, dimensões de vegetação e mobiliário sem cadastro são estimados/artísticos,
explicitados na interface. Não é reconstrução arquitetônica fiel ou levantamento
cadastral. Os dados OSM permanecem ODbL; assets/texturas próprios têm aviso MIT.

Consulte [fontes e licenças](docs/graphics-lab/sources.md),
[arquitetura e alternativas](docs/graphics-lab/architecture.md) e o
[roteiro, medições, capturas e vídeo](docs/playtests/issue-23.md).
WebGL2 acelerado é necessário para a experiência pretendida; a meta inicial é
60 FPS no desktop, sem garantia para outros hardwares. SwiftShader/software foi
consideravelmente mais lento. A aplicação continua funcionando como laboratório,
com perfis simples para comparação. Nenhum serviço ou asset foi comprado.

## Requisitos e instalação

- Node.js 24, versão 24.15.0 ou superior dentro da série 24 (`.nvmrc`).
- npm 11, incluído no Node.js 24. O projeto usa exclusivamente npm.
- Python 3 (somente biblioteca padrão) para reproduzir/verificar os pacotes geográficos no `npm run check`.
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
| `npm run asset:character` | Gerar o GLB original local a partir de primitivas |
| `npm run asset:character:check` | Conferir se o GLB corresponde ao gerador versionado |
| `npm run build` | Typecheck e bundle de produção em `dist/` |
| `npm run preview` | Servir o build já gerado, normalmente na porta 4173 |
| `npm run check` | Lint, typecheck, testes, verificação do GLB e build, como na CI |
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
    character/     # Configuração, camada Three.js, carregamento e descarte do modelo
    hud/           # HUD React e minimapa SVG com vias já carregadas
  test/setup.ts    # Matchers de DOM e limpeza entre testes
e2e/map.spec.ts    # Integração real com WebGL e OpenFreeMap
e2e/3d.spec.ts     # Perspectiva 3D, DEM, fallbacks e avaliação móvel
e2e/character.spec.ts # Personagem real, retry, preservação de modos e avaliação móvel
e2e/hud.spec.ts    # Câmera suave, HUD, minimapa, borda temporária e custo móvel
public/models/    # GLB original, origem e licença MIT do modelo
scripts/generate-character.mjs # Receita original reproduzível do GLB
public/terrain-attribution.html # Créditos do DEM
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
profundo, áreas verdes discretas, ruas cinza e vias principais douradas. O mapa
inicia em 2D; a visualização 3D e o controle do personagem são opcionais.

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

## Homologação do experimento 3D

Na branch deste PR, execute `npm ci` e `npm run dev`. Abra a URL informada e siga:

1. Confirme que o mapa 2D continua funcionando.
2. Abra **Visão 2D / 3D** e clique em **Edifícios 3D**. A câmera aproxima até pelo
   menos zoom 16 e inclina 55° no desktop ou 45° no perfil móvel.
3. Ajuste **Inclinação**, gire com botão direito ou Shift + setas e clique em um
   edifício para consultar sua altura/base e a origem do valor.
4. Ative **Relevo experimental** e afaste o zoom até 14 para observar o entorno.
5. Volte a **Mapa 2D**: inclinação zero, sem extrusões ou DEM; centro, zoom e direção
   atuais são preservados. Relevo fica desligado também na próxima montagem/retry.

As extrusões usam somente footprints reais da camada `building`, a partir do zoom
14, respeitando `hide_3d`. `render_height` tem prioridade sobre `height` e a base
usa `render_min_height`/`min_height`; bases são limitadas ao intervalo 0–altura.
Altura ausente, inválida ou não positiva usa **6 m**, identificados em âmbar como
estimativa local. Não inventamos edifícios onde não há geometria.

O [esquema OpenMapTiles](https://openmaptiles.org/docs/schema/#building) informa que
as alturas do provedor podem resultar de aproximações. Por isso volumes azuis não
são apresentados como medições: a interface informa a incerteza, inclusive na
seleção. Não há garantia de fidelidade arquitetônica, levantamento ou visual de GTA.

Áreas sem edifícios continuam com o mapa base e mostram um aviso. Abaixo do zoom
14, a interface pede aproximação. Falhas ou falta de dados de relevo removem o DEM
e mantêm uma base plana, sem bloquear edifícios e navegação 2D.

### Relevo e elevação

O experimento usa [Mapzen Terrain Tiles no AWS Open Data](https://registry.opendata.aws/terrain-tiles/)
em formato Terrarium. Acesso público sem conta/chave, confirmado em Florianópolis.
O DEM representa o solo aproximado, não a altura dos prédios. Exagero **1×**, tiles
de 256 px e nível máximo **12** para limitar o custo; resolução e acurácia variam
conforme a fonte. A leitura no centro pode ser nula enquanto os dados carregam.

Os [créditos do relevo](public/terrain-attribution.html) também são acessíveis pelo
rodapé do mapa, com referências a Mapzen, USGS, NOAA e provedores regionais.
Sem SLA ou funcionamento offline. Não houve contratação, criação de conta,
provisionamento AWS ou inserção de credenciais. Custos futuros de hospedagem,
tráfego, provedor ou acervos de maior resolução exigem uma decisão separada.

### Desempenho

O perfil inicial usa largura de tela/ponteiro: em mobile, razão de pixels até
**1,25**, inclinação máxima **50°** e cache máximo de **64** tiles por fonte;
no desktop, razão até **2**, inclinação máxima **60°** e cache **128**. A razão é
arredondada para pixels inteiros pelo renderer. O DEM só é solicitado após ativação.
Não há polling por frame, sombras adicionais ou geometria sintética.

O cenário Playwright móvel compara navegação real 2D/3D com viewport 390×844,
DPR 3 e CPU desacelerada 4×. Registra intervalos rAF e heap JS em artefato JSON.
Isso é um proxy de responsividade no desktop, não FPS de GPU, consumo de bateria,
memória de vídeo ou garantia em celular físico. Consulte o
[relatório do experimento](docs/playtests/issue-3.md) e valide em hardware real.

## Personagem e movimento virtual

Abra **Visão 2D / 3D** e aguarde **Personagem pronto · 1,75 m**. Use
**Centralizar personagem**: a câmera entra no modo de inspeção 3D, aproxima para
zoom 21,5 e aponta para a frente do personagem. No perfil móvel, o painel fecha
automaticamente para não cobrir o modelo. Gire, ajuste a inclinação ou afaste o
zoom para inspecionar o entorno. Por padrão, setas controlam a câmera.

Para caminhar, clique em **Controlar personagem**. O painel fecha, o canvas recebe
foco, a câmera entra em acompanhamento suave e o teclado do MapLibre é desativado
temporariamente. **WASD ou setas** movem
na direção relativa à rotação atual da câmera (W/↑ = frente, S/↓ = trás,
A/← = esquerda, D/→ = direita). O personagem vira para a direção de deslocamento.
**Esc** ou **Sair do controle** restaura a navegação do mapa. Mouse e toque continuam
permitindo inspecionar/girar a câmera e passam para **Câmera livre** por interação nativa.
Perder foco, entrar em controles HTML ou
ocultar a aba interrompe a caminhada; voltar exige nova tecla, sem retomar sozinho.
As teclas de movimento só são capturadas com o canvas em foco e sem modificadores.

[`characterMotion.ts`](src/features/map/character/characterMotion.ts) configura
**1,5 m/s**, delta máximo **50 ms** e limites virtuais oeste **-48.55005**, leste
**-48.54945**, sul **-27.5978**, norte **-27.5972**. Ajuste limites junto da posição
inicial se mudar de local. São aproximadamente 59 × 67 m na Praça XV; limites
retangulares do protótipo, sem garantia de área caminhável. Um passo que ultrapasse
a borda é recusado, informa o limite e encerra o loop até nova entrada.
Diagonais são normalizadas. Metros usam a escala Mercator na latitude atual;
delta limitado descarta tempo excedente em pausas/lentidão para evitar saltos.
Movimento é virtual, não representa GPS nem oferece colisões com edifícios.

Estado, entrada (`playerInput.ts`), atualização métrica (`characterMotion.ts`),
agendamento (`movementSession.ts`), câmera (`followCamera.ts`) e renderização
(`characterLayer.ts`) são separados.
Braços/pernas oscilam em oposição conforme distância percorrida; **idle** é a pose
de descanso estática, sem respiração contínua. A camada usa a posição atual para
consultar o DEM a cada passo. Se faltam dados sob os pés, aguarda, sem avançar
invisivelmente. Sem relevo, conserva base plana. O recorte de exploração continua
temporário: não representa uma barreira física ou regra definitiva do produto.

### Câmera e HUD Noite Atlântica

**Acompanhar** usa interpolação exponencial em metros/Mercator, com resposta de
0,18 s e delta máximo de 50 ms. Enquadra os pés perto de **62% da altura da tela**,
com zoom **21,2** e inclinação **55°** (até 50° no perfil móvel). Preserva o bearing:
WASD permanece relativo à câmera, sem realimentar a direção ao girar o personagem.
O acompanhamento não usa mais recortes de recentralização. Transições também
convergem suavemente ao iniciar, redimensionar ou retomar de visão livre.

**Câmera livre** deixa pan, zoom, rotação e inclinação nas mãos do jogador enquanto
WASD/setas continuam controlando o personagem com o canvas em foco. Arrastar,
girar, usar zoom ou ajustar o slider libera o acompanhamento automaticamente.
Clique em **Acompanhar** para voltar. Os botões de câmera devolvem foco ao canvas;
configurações HTML mantêm seu teclado. Ao sair do controle, a câmera restaura seu
padding e as setas voltam ao mapa. A câmera para seu RAF ao estabilizar e pausa
em blur/aba oculta; não mantém renderização contínua com o personagem parado.

O HUD mostra orientação geográfica, ritmo de caminhada (nominal da simulação,
0 ou 1,5 m/s) e **Nenhuma missão ativa**. Não existe sistema de missões nesta issue.
No modo de jogo, os painéis técnicos e o cabeçalho são reduzidos. **Configurações ·
Visão 2D / 3D**, navegação nativa, saída e créditos cartográficos continuam acessíveis.
Quando a borda é alcançada, o aviso informa que o recorte será revisto e pede
retorno à área de teste, sem tratá-lo como colisão física.

O minimapa é um **SVG norte para cima**, cobrindo 120 m, com personagem, limite
temporário e vias reais da fonte `transportation` já carregada pelo mapa principal.
Não cria outro MapLibre, canvas, contexto WebGL ou fetch de tiles. Atualiza somente
por eventos da fonte, no máximo uma consulta por segundo; limita a 80 caminhos,
1.600 pontos desenhados e 4.000 segmentos examinados por atualização. Vias ausentes
exibem **vias sem dados**, preservando personagem/área, sem inventar ruas.
Pode ser desligado em **Minimapa simplificado**, removendo também suas consultas/listeners.
Não mostra edifícios/DEM, rota ou cartografia completa e não funciona como radar de missões.

Relatório de suavidade, comparação do custo gráfico, capturas e vídeo em
[issue-6.md](docs/playtests/issue-6.md). MapLibre continua sendo uma câmera de mapa
inclinada: não há câmera física com colisões, oclusão resolvida ou zoom de um jogo AAA.

Posição inicial: **Praça XV de Novembro**, Florianópolis, longitude **-48.54975**,
latitude **-27.59750**. É uma posição virtual no parque público mapeado no
[OpenStreetMap, way 130549883](https://www.openstreetmap.org/way/130549883), não GPS.
Edite [`characterConfig.ts`](src/features/map/character/characterConfig.ts) para
alterar coordenadas, altura, orientação e câmera de inspeção. Norte = 0°;
o modelo GLB tem +Y para cima e +Z para a frente.

**Trevvos Citizen** é um modelo original procedural criado por Codex para Trevvos
GTA: 54.808 bytes, 416 triângulos, 17 malhas/oito materiais e quatro pivôs de membros,
sem texturas externas ou clips importados. Arquivo em `public/models/trevvos-citizen.glb`; autoria, receita e
[licença MIT](public/models/LICENSE.txt) estão em
[`public/models/README.md`](public/models/README.md). Não contém assets de GTA ou
modelo de terceiros. A licença do modelo/gerador não altera a dos outros arquivos.

A camada Three.js é carregada por import dinâmico após o mapa estar pronto. Usa o
mesmo canvas/contexto WebGL e buffer de profundidade (`renderingMode: '3d'`), com
`autoClear=false`; não limpa o mapa, não força perda de contexto e não possui loop
RAF próprio. O controlador solicita quadros somente durante entrada ativa e cancela
ao parar/perder foco/desmontar. A câmera pode concluir uma transição finita após
a parada e então cancela seu RAF. Iluminação por duas luzes, sem sombras adicionais.

A escala usa metros convertidos por Mercator na latitude do personagem. Os pés
são normalizados para o chão, com offset de 3 cm contra z-fighting. Com relevo, a
camada consulta o DEM **na posição do personagem**, durante passos e em eventos de terreno/idle.
Enquanto a elevação não estiver disponível, oculta o modelo e informa o estado;
sem DEM, utiliza o mesmo plano zero do mapa. Altitude é aproximada, não levantamento.

Falha no GLB/import/renderizador ou timeout de 20 s informa indisponibilidade e
oferece **Recarregar personagem**. Isso mantém mapa, câmera e modos existentes.
Desmontagem/retry abortam o fetch, invalidam respostas tardias, removem a camada
e liberam geometrias, materiais, texturas/imagens, listeners, timers e renderer.

O zoom máximo passa a 22 para permitir inspeção de um humanoide em escala real.
É overzoom de cartografia existente, não aumento da precisão/detalhe geográfico.
Em zooms urbanos distantes, 1,75 m ocupa poucos pixels; use o controle de inspeção.
Relatório, desempenho e capturas em [issue-4.md](docs/playtests/issue-4.md).
Validação de movimento, capturas e gravação em [issue-5.md](docs/playtests/issue-5.md).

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
Também verifica edifícios reais, câmera inclinada, DEM, fallback sem footprints,
retorno ao 2D e avaliação móvel com CPU 4×. Gera capturas 3D e relatório de navegação.
Inclui o personagem no mesmo canvas, inspeção, relevo sob os pés, GLB local,
falha/retry do modelo, preservação dos modos e órbita móvel com CPU 4×.
Screenshots e traces ficam em `test-results/` (ignorado pelo Git).

Esses testes são separados de `npm run check` porque exigem WebGL, um Chromium
instalado e disponibilidade do provedor externo. A CI padrão permanece determinística
com testes de DOM sem rede. A renderização real depende do suporte gráfico do ambiente.
O build pode avisar sobre o tamanho do bundle do MapLibre; esse aviso não é ocultado.

## Escopo e segurança

Esta etapa não implementa afazeres, missões/economia, KM One, veículos controláveis,
Instagram, clima real, colisões completas, personalização, backend ou multiplayer.
O backlog antigo permanece preservado até reorganização; não iniciar a antiga #7.
Não há deploy ou serviço pago nesta etapa. As integrações externas de runtime
são tiles/glifos do OpenFreeMap e, quando ativado, DEM público Mapzen/AWS.
Three.js, seu código e o modelo são servidos localmente; nenhum serviço 3D foi contratado.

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
