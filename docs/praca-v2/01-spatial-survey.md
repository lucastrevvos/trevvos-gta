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
  centroide ou medição. Filtro interior usa vértices internos (não cobertura
  integral nem consulta topológica certificada); recorte visual SVG.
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
