# Experimento de edifícios e terreno 3D — issue #3

Validação técnica de desenvolvimento em 11/12/2026. Não substitui homologação do
Product Owner nem avaliação em celular físico. Sem personagens, movimentação de
personagens ou multiplayer.

## Resultado funcional

- Geometrias reais de edifícios: OpenFreeMap, camada `building` do esquema OpenMapTiles.
  Uma consulta de desenvolvimento ao tile 14/5982/9499 retornou 63 geometrias,
  com `render_height` e `render_min_height`. É uma amostra, não estatística de cobertura.
- Extrusão em metros, sem multiplicação estética das alturas. `hide_3d` é respeitado.
  Valores do provedor são indicados como potencialmente estimados. Quando não há
  altura válida, somente o footprint real é extrudado a 6 m e identificado em âmbar.
- Base zero é válida; bases inválidas usam zero e valores acima da altura são
  limitados à altura. Selecionar um volume exibe altura, base e origem/incerteza.
- Inclinação e rotação funcionam. Modo 2D inicial e retorno ao 2D preservam a
  navegação; retornar desliga extrusão e relevo sem reconstruir a instância.
- Terrain Tiles público respondeu com HTTP 200 e CORS em Florianópolis. Terrarium
  representa elevação aproximada do solo; não representa altura de prédios.
- Relevo opcional, exagero 1×, nível máximo de tiles 12. Falha, timeout ou ausência
  de elevação desativam o DEM e mantêm o plano base e as extrusões.
- Região sem footprints foi simulada com MVT vazio no Playwright: aviso de
  cobertura ausente, sem volumes inventados e com opção de voltar ao mapa 2D.

## Verificações

- `npm run check`: lint, typecheck, 25 testes e build aprovados.
- `npm run test:e2e`: 6 cenários aprovados no build de produção, Chromium 160 local.
  Incluem terreno real, DEM bloqueado, MVT vazio, câmera, seleção de altura, retorno
  ao 2D e regressões de navegação, GPS, rede e WebGL da issue #2.
- `npm audit --audit-level=high`: zero vulnerabilidades.
- Nenhuma dependência nova, serviço contratado, conta ou credencial adicionada.

## Avaliação móvel

Windows, Chromium 160/Playwright 1.66, viewport 390×844, DPR emulado 3 e CPU 4×.
Medições locais durante arraste com mudança de coordenadas confirmada. O painel
de controles permanece fechado durante a amostragem para não interceptar o gesto.

Resultados de duas execuções, com o mesmo código de renderização. A execução B
é o registro persistido no JSON; a execução A foi a suíte completa:

| Cenário | Amostras rAF | Mediana do intervalo | p95 do intervalo |
| --- | ---: | ---: | ---: |
| Base 2D — A | 42 | 33,3 ms | 50,1 ms |
| Extrusões 3D — A | 36 | 50,0 ms | 66,7 ms |
| Base 2D — B | 37 | 49,9 ms | 66,7 ms |
| Extrusões 3D — B | 34 | 50,0 ms | 66,7 ms |

Heap JS após 3D: aproximadamente 29,4 MB em A e 16,9 MB em B, com variação de GC;
não é pico de memória, não inclui GPU nem todo o processo do navegador.
Canvas com largura física 488 px para 390 px CSS, após
arredondamento do limite 1,25. Um registro JSON separado acompanha este relatório
em [issue-3/mobile-performance.json](issue-3/mobile-performance.json).

Os intervalos rAF são um **proxy de responsividade**, não FPS do renderer MapLibre.
A emulação de CPU não reproduz GPU, temperatura, bateria, rádio e pressão de memória
de um celular. Houve aumento do intervalo mediano em 3D em A e resultado semelhante
em B; a variabilidade impede uma conclusão causal robusta ou promessa de fluidez.
Relevo estava desligado na comparação
para isolar extrusões; o cenário desktop valida o DEM, sem benchmark móvel de terreno.

Mitigações: 2D por padrão, 3D e DEM opt-in; teto móvel de inclinação 50°, razão de
pixels 1,25 e cache de 64 tiles por fonte; sem sombras extras, animação contínua,
polling por frame ou pré-carregamento de regiões. A inspeção de cobertura ocorre
em `idle`. Ainda é necessário homologar em aparelhos físicos antes de expandir o uso.

O build mantém o aviso de bundle grande: aproximadamente 1,318 MB de JavaScript
minificado (371 kB estimados em gzip), além do worker de 524 kB. O aviso não foi ocultado.

## Capturas inspecionadas

![Edifícios 3D com altura consultada, desktop](issue-3/buildings-desktop.png)

![Relevo e contexto urbano, desktop](issue-3/terrain-desktop.png)

![Perspectiva 3D no perfil móvel](issue-3/buildings-mobile.png)

Cartografia: OpenFreeMap, © OpenMapTiles e © OpenStreetMap contributors.
Relevo: Mapzen Terrain Tiles, USGS, NOAA e provedores regionais; consulte os
[créditos completos](../../public/terrain-attribution.html).

## Limites e custos potenciais

Cobertura, data, precisão e resolução dos dados variam. O provedor de edifícios
não informa se cada `render_height` foi medido ou estimado. Formas são extrusões
de footprints, sem telhados detalhados, fachadas ou fidelidade arquitetônica/GTA.
Não há SLA dos serviços públicos. O modo 2D também depende da rede cartográfica.

Não há cobrança ou conta provisionada por esta implementação. Uma futura troca
de provedor, hospedagem própria, DEM de maior resolução, tráfego elevado ou serviço
comercial pode ter custos e deve passar por decisão explícita separada.

Fontes consultadas: [OpenMapTiles](https://openmaptiles.org/docs/schema/#building),
[Terrain Tiles/AWS Open Data](https://registry.opendata.aws/terrain-tiles/),
[atribuições Tilezen](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

## Homologação local

```sh
git fetch origin
git switch feat/3-buildings-terrain-experiment
npm ci
npm run dev
```

Abra a URL do Vite. Em **Visão 2D / 3D**, selecione **Edifícios 3D**, ajuste a
inclinação, gire e selecione um edifício. Ative o relevo e afaste para zoom 14.
Compare com **Mapa 2D**. Consulte os estados de falha e a atribuição no rodapé.

```sh
npm run check
npx playwright install chromium
npm run test:e2e
```

As novas capturas e o JSON ficam em `test-results/`; as imagens deste documento
registram a execução revisada do experimento, não garantem dados futuros iguais.
