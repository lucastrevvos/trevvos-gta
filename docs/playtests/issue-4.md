# Personagem 3D estático — validação da issue #4

11/12/2026. Relatório técnico com capturas reais do Chromium, sem substituir
homologação pelo Product Owner ou teste em celular físico.

## Entrega e origem

Humanoide estilizado original **Trevvos Citizen**, criado proceduralmente por
Codex para Trevvos GTA, sob direção do mantenedor. Não usa assets de GTA, modelo
de terceiros, pessoa real ou serviço de geração pago. GLB glTF 2.0 local em
`public/models/trevvos-citizen.glb`, sob [licença MIT](../../public/models/LICENSE.txt).
Autoria/receita em [models/README.md](../../public/models/README.md).

| Propriedade | Valor verificado |
| --- | --- |
| Arquivo GLB | 47.560 bytes |
| Triângulos | 416 |
| Malhas / materiais | 8 / 8 |
| Texturas / animações / rig | Nenhum |
| Altura | 1,75 m |
| Eixos do modelo | +Y para cima, +Z para a frente |
| Frente geográfica inicial | Norte, 0° |
| Posição virtual | -48.54975, -27.59750 |
| Área pública | Praça XV de Novembro, Florianópolis |

A posição foi conferida no parque do OpenStreetMap
[way 130549883](https://www.openstreetmap.org/way/130549883), também consultado pela
[API oficial](https://api.openstreetmap.org/api/0.6/way/130549883/full.json).
É configuração virtual, não coleta de GPS nem garantia de passagem física livre.

## Escala, terreno e profundidade

A camada customizada usa Three.js no mesmo canvas/contexto WebGL2 do MapLibre,
com `renderingMode: '3d'`, profundidade compartilhada e `autoClear=false`. Não
limpa cor/profundidade nem força perda de contexto ao desmontar. Preserva o
framebuffer/viewport usados pelo mapa e redefine o estado do renderer entre usos.

O GLB é normalizado pelos bounds para 1,75 m, com pés no zero local. A transformação
converte metros para Mercator na latitude configurada, mantém o eixo vertical e
aplica orientação geográfica. Um offset de 3 cm evita z-fighting com a superfície.
O teste automatizado verifica altura, altitude e quatro orientações cardeais.

Com terreno ativo, a elevação é consultada **na posição do personagem**, em eventos
`terrain`/`idle`; o modelo aguarda oculto se ainda não há elevação. Desligar/falhar
o DEM retorna ao mesmo plano zero do mapa. O DEM é aproximado e não representa
calçadas, degraus ou microdesníveis. Iluminação estilizada, sem sombras dinâmicas.

## Ciclo de vida e falhas

- Three.js/camada são importados após o mapa carregar. O GLB é buscado no próprio
  servidor; nenhuma dependência externa de modelo, textura ou decoder.
- Erro de import/modelo/renderizador ou prazo de 20 s informa falha e permite retry.
  Mapa, câmera, edifícios e relevo continuam independentes.
- Remoção aborta fetch, invalida a geração assíncrona, remove listeners e timers,
  geometrias/materiais/texturas/imagens e renderer. Recursos compartilhados dentro
  do modelo são descartados uma vez; respostas tardias também são liberadas.
- O contexto pertence ao MapLibre. Não há `forceContextLoss`, canvas extra ou RAF
  contínuo para um personagem parado. O mapa só é repintado quando necessário.
- Retry do personagem substitui apenas sua camada. StrictMode e retry do mapa
  invalidam as sessões antigas antes de uma nova instância.

## Verificações executadas

- `npm run check`: lint, typecheck, 40 testes, GLB reproduzível e build aprovados.
- `npm run test:e2e`: 9 cenários aprovados no build de produção. Incluem GLB local,
  inspeção 3D, DEM sob os pés, retorno ao 2D, erro 404/retry sem reiniciar mapa,
  cenário móvel e regressões de edifícios, terreno, GPS, rede e WebGL.
- O teste de asset decodifica o GLB real e verifica escala, origem/licença, ausência
  de referências externas e limite de polígonos; o gerador confere igualdade binária.
- Unidade cobre contextos compartilhados, profundidade, coordenadas/orientação,
  descarte deduplicado, respostas tardias, timeout e remoções concorrentes com retry.
- Capturas de desktop/plano, desktop/DEM e mobile inspecionadas visualmente.

## Desempenho e limites

Cenário: Windows, Chromium 160, Playwright 1.66, viewport 390×844, DPR 3 e CPU
desacelerada 4×. Órbita da câmera confirmada, personagem parado, DEM desligado.
[JSON bruto](issue-4/character-performance.json): 41 intervalos rAF, mediana
49,9 ms e p95 66,7 ms. Heap JS amostrado de aproximadamente 15,4 MB para o conjunto
da página; não é pico, memória de GPU ou custo isolado do personagem.

Esses intervalos são proxy de responsividade do navegador, não FPS do renderer.
Não há comparação causal sem personagem nem simulação da GPU, bateria, rádio e
memória de um aparelho físico. Portanto não há promessa de 60 FPS em celular.
O terreno foi validado funcionalmente em desktop; não foi benchmarkado em mobile.

O modelo adiciona oito malhas opacas sem texturas, rig ou animação. A importação
dinâmica mantém Three.js fora do chunk inicial, mas ainda há custo de transferência
e compilação: chunk de personagem/Three.js ~618 kB minificado (~155 kB gzip),
além do principal ~1,322 MB (~373 kB gzip) e worker MapLibre ~524 kB. O aviso de
bundle grande permanece visível. Limites de pixels/cache/inclinação da issue #3
continuam ativos.

Inspeção em zoom 21,5 (máximo 22) usa overzoom do mapa existente. Um humanoide
realista em escala ocupa poucos pixels no zoom urbano original; aproximar não
adiciona fidelidade ao mapa, prédios ou DEM. O modelo não é rigado; animação,
movimentação, personalização e multiplayer ficam fora desta etapa.

## Capturas reais

![Personagem sobre o mapa/plano, desktop](issue-4/character-flat-desktop.png)

![Personagem sobre o relevo real, desktop](issue-4/character-terrain-desktop.png)

![Inspeção em viewport móvel](issue-4/character-mobile.png)

Cartografia: OpenFreeMap, © OpenMapTiles e © OpenStreetMap contributors. Relevo:
Mapzen, USGS, NOAA e [demais provedores](../../public/terrain-attribution.html).
Personagem original Trevvos Citizen: MIT. Não houve contratação de serviço pago.

## Homologação local

```sh
git fetch origin
git switch feat/4-static-map-character
npm ci
npm run dev
```

Abra a URL do Vite. Em **Visão 2D / 3D**, aguarde o personagem e pressione
**Centralizar personagem**. Inspecione frente/laterais girando a câmera e
ajustando inclinação. No perfil móvel o painel fecha para liberar a visualização.
Ative o relevo, confira **Pés no DEM** e volte ao **Mapa 2D**. O personagem não
responde a comandos de movimento; as setas continuam navegando a câmera.

```sh
npm run check
npx playwright install chromium
npm run test:e2e
```

As novas capturas e JSON ficam em `test-results/`. Para reproduzir o asset,
`npm run asset:character`; a licença e o gerador devem acompanhar sua distribuição.
