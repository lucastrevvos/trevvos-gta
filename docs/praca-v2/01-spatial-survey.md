# Trevvos GTA V2 — etapa 01: planta espacial (#55)

Decisão do PO em 16/12/2026: reconstrução ponto a ponto, sem herdar a maquete.
Branch a partir de main 3e26843, não da #53. PRs #52 e #54 e todos
os seus commits continuam preservados, sem merge. O laboratório anterior não
foi alterado. A rota /praca-xv-v2 é independente: sem Three.js, streaming, NPCs
ou geometria 3D nesta etapa. A direção A (Summer Afternoon) permanece para
as etapas de modelagem, não como fonte geográfica.

## Resultado da extração

- Fonte: scripts/geography/centro-source.json, snapshot 12/12/2026, ODbL-1.0.
- 233 registros no recorte por interseção de caixas envolventes.
  O polígono da praça tem área projetada aproximada de 10515 m².
  Região de conferência inclui contexto imediato (não área autorizada para modelagem).
- Mantidos IDs, versões, coordenadas lon/lat e tags do snapshot. Transformação
  métrica afim WGS84 (origem do projeto, X leste / Z sul) sem deslocamento de
  entidades; arredondamento local 0,1 mm computacional, não precisão cadastral.
- A caixa envolvente da entidade serve como âncora de inspeção, não porta,
  centroide ou medição. Filtro espacial testa vértices, interseção de segmentos e contenção de
  polígonos; uma interseção não significa contenção integral. Recorte visual SVG.
- Nenhuma nova camada oficial incorporada. O estudo florístico parcial de
  27/04/2026 (175 indivíduos, 48 espécies; DAP >= 5 cm) não publica posições
  individuais no resumo. Quatro árvores internas no OSM não representam o
  conjunto real. Não transformar contagem em árvores aleatórias.
- Fonte municipal confirma revitalização iniciada em setembro de 2026, prevista
  para seis meses, com revisão dos apoios da Figueira. Não assumir concluída.

## Como fechar as lacunas (antes de homologar)

| Insumo necessário | Fonte / estado |
| --- | --- |
| Ortofoto recente e metadados | [GeoPortal](https://geoportal.pmf.sc.gov.br/map), [REPLAN](https://redeplanejamento.pmf.sc.gov.br/pt-BR/gestao-territorial/geoportal): mapa/exportação disponíveis segundo documentação; tentativa de consultar WFS não retornou dados neste ambiente. Licença de incorporação pendente. |
| Coordenadas, espécies, altura e copa das árvores | [Estudo Tubbs, Martins e Caddah](https://doity.com.br/anais/-orum-Catarinense%20de%20Arborizac%C3%A3o%20Urbana%20e%20VII%20Encontro%20Regional%20Sul/trabalho/516263), resumo consultado; base por indivíduo pendente. |
| Diagnóstico e apoios atuais | [FloripAmanhã](https://floripamanha.org/2026/09/floripamanha-participa-de-nova-etapa-de-revitalizacao-da-figueira-centenaria-da-praca-xv/), [Prefeitura](https://www.floripa.sc.gov.br/radio/noticia.php?id=86); relatório/mapa técnico não obtidos. |
| Contornos de canteiros, mobiliário e degraus | Geometria atual e direitos de uso pendentes. Sem suposição por desenho de caminhos. |
| Orientação de fachadas e dimensões | Fotos orientáveis e levantamento atual; não inferir fachada do número da aresta OSM. |

Canal público REPLAN: redeplanejamento@floripa.sc.gov.br. Solicitar, sem enviar
automaticamente: camadas georreferenciadas de arborização, jardins, mobiliário,
levantamento de cotas e ortofoto da Praça XV; data, CRS, precisão, licença
comercial e redistribuição. Caso não haja dados autorizados, levantamento
fotográfico próprio, referenciado a pontos verificáveis, sem capturar pessoas
como assets. Não pedir ao PO levantamento em campo antes de esgotar fontes.

## Portão V2.01

Cada correção futura terá ID, geometria, fonte, data, confiança e comparação
com referência. Só avançar para V2.02 quando o PO validar a planta e as lacunas
críticas de posição estiverem resolvidas. Não modelar terreno nesta entrega.
A planta não é aprovação gráfica do jogo.

## Verificação

npm run asset:survey:check reproduz o JSON a partir da fonte pinada.
Testes verificam seleção, IDs, escala e ausência de afirmação de completude.
Não executei localmente; CI do PR será fonte de execução. Sem dependências novas.

## Segunda revisão: conferência externa e fontes

A extração continua com 233 registros. Interseção com o limite OSM:
- tree: 4
- path: 28
- monument: 5
- building: 0
- plaza: 1
- garden: 0
- fair: 0
- equipment: 2

Os cinco jardins registrados são do entorno, não um cadastro de canteiros
internos (0 interseções). Posto PM way/985862702 fica no entorno,
fora do polígono OSM; banca e floricultura o intersectam. Não deslocar nenhuma
dessas entidades por conveniência visual. Quatro árvores internas continuam
identificadas. O limite OSM é apenas o recorte atual, não um limite cadastral.

Exportação: /data/praca-xv-v2.geojson (WGS84 lon/lat, sem projeção local,
IDs/versões preservados, ODbL, sem fotos). Abrir no QGIS sobre ortofoto
autorizada para conferência. Regenerado junto com survey.json, validado
pelo mesmo asset:survey:check e teste de igualdade de todas as geometrias.

Em 16/12/2026 foram consultados novamente:
- [GeoPortal](https://redeplanejamento.pmf.sc.gov.br/pt-BR/gestao-territorial/geoportal)
  confirma mapa e downloads; páginas de downloads e geoserviços exigem JS.
  A consulta WFS GetCapabilities em geofloripa.pmf.sc.gov.br/geoserver/Geoportal/ows
  não pôde ser acessada neste ambiente; isso não demonstra indisponibilidade geral.
- [FAQ oficial](https://redeplanejamento.pmf.sc.gov.br/pt-BR/servicos/perguntas-frequentes)
  indica geoportal@floripa.sc.gov.br para dúvidas sobre levantamentos e
  gabinete.floram@floripa.sc.gov.br para arborização. Solicitação preparada
  em 02-data-request.md, ainda não enviada.
- [Centro Leste](https://redeplanejamento.pmf.sc.gov.br/pt-BR/projetos/centro-leste):
  anteprojeto de 2022 para requalificação das vias do entorno; não prova
  o estado implantado atual nem fornece cadastro arbóreo.
- [SIGSC](https://sigsc.sc.gov.br/download/): ortofoto e MDT/MDS de 2010.
  Possível referência histórica do terreno, não substitui levantamento recente.
- [Resumo florístico](https://doity.com.br/anais/-orum-Catarinense%20de%20Arborizac%C3%A7%C3%A3o%20Urbana%20e%20VII%20Encontro%20Regional%20Sul/trabalho/516263):
  altura, CAP e área de copa foram registrados, mas a tabela individual
  e as coordenadas não estão no resumo público.

Nenhum dado novo de posição verificada foi obtido. Mantém-se o bloqueio
da etapa 01 até obter fonte georreferenciada adequada ou levantamento próprio.
