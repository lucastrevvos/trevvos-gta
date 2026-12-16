# V2.18.1 — Auditoria de referências da Praça XV

Em 16/12/2026 o PO redirecionou a prioridade: reconstruir a praça antes
de V2.19 (carro). Nenhuma posição nova foi inventada nesta etapa.

## Evidência e lacunas

Snapshot OSM de 12/12/2026: survey.json, praça way/130549883,
área 10.515 m². Há 14 pontos natural=tree no recorte, dos quais
quatro âncoras dentro do polígono da praça (teste ponto-em-polígono):
node/5055011571, node/5711754286, node/9113972647, node/9113972650.
Cinco registros garden no recorte, nenhum com âncora interna.
Não há inventário de bancos, cercas internas ou lixeiras da praça.
Essa contagem é de registros cartográficos, não de árvores reais.

### Fontes verificadas em 16/12/2026

| Fonte | Data/escopo | Uso e limite |
|---|---|---|
| [GeoPortal oficial](https://redeplanejamento.pmf.sc.gov.br/pt-BR/gestao-territorial/geoportal) | IDE municipal | Cartografia pública; verificar metadados/licença de cada camada |
| [Mapa interativo](https://geoportal.pmf.sc.gov.br/map) | Camadas municipais | Consulta visual; interface JS não inspecionada nesta sessão |
| [Cartilha GeoPortal](https://strapi.redeplanejamento.pmf.sc.gov.br/uploads/Cartilha_Basica_Geo_Portal_maio2024_24bf73104e.pdf#page=7) | Ortofoto PMF 2016, escala 1:1.000 | Referência histórica, não estado atual; GSD e licença não confirmados |
| [Tutorial geosserviços](https://redeplanejamento.pmf.sc.gov.br/pt-BR/documentos/tutorial-geoservicos-geoportal) | WMS municipal | Endpoint documentado geofloripa.pmf.sc.gov.br/geoserver/Geoportal/ows; GetCapabilities não acessível pela ferramenta web |
| [SIGSC download](https://sigsc.sc.gov.br/download/) | Ortofoto RGB, MDT, MDS de 2010 | Referência histórica; licença específica pendente |
| [SIGSC WMS](https://sigsc2.ciasc.sc.gov.br/wms-urls.html) | Serviço estadual | Endpoint documentado sigsc.sc.gov.br/sigserver/SIGSC/wms; GetCapabilities não acessível pela ferramenta web |
| [Tubbs, Martins e Caddah](https://doity.com.br/anais/-orum-Catarinense%20de%20Arboriza%C3%A7%C3%A3o%20Urbana%20e%20VII%20Encontro%20Regional%20Sul/trabalho/516263) | Set/2025–mar/2026, resumo publicado 27/04/2026 | 175 indivíduos com DAP >=5 cm, 48 espécies, 20 famílias, resultados parciais. Altura, CAP, área de copa coletadas. Coordenadas e dados individuais não publicados no resumo. |
| [Prefeitura, revitalização](https://floripa.sc.gov.br/radio/noticia.php?id=86) | Início 21/09/2026 | Manejo arbóreo, escoras e cabeamento; previsão seis meses, estado final não confirmado |
| [FloripAmanhã](https://floripamanha.org/2026/09/floripamanha-participa-de-nova-etapa-de-revitalizacao-da-figueira-centenaria-da-praca-xv/) | 18/09/2026 | Diagnóstico arbóreo da Arboran; solicitar dados autorizados; não redistribuir fotos sob licença NC-ND |
| [Inventário viário PMArbo](https://redeplanejamento.pmf.sc.gov.br/pt-BR/noticias/inventario-pmarbo) | Desde jun/2026 | Levantamento viário amostral, não presumir cobertura da praça |

## Próximos insumos, em ordem

1. Executar probe de metadados WMS (Node 24, sem dependências).
   Confirmar camada, data, CRS, resolução, licença e abrangência.
2. Solicitar ao GeoPortal/FLORAM ortofoto mais recente, levantamento
   cadastral de canteiros/mobiliário e diagnóstico arbóreo espacial.
   Solicitar aos autores do estudo tabela individual georreferenciada
   e autorização explícita para derivação/redistribuição em jogo.
3. Se necessário, levantamento próprio: fotos originais de troncos,
   bancos e grades, percurso dos caminhos, pontos de controle
   identificáveis e medidas. Não usar GPS de celular como precisão
   centimétrica. Registrar data, orientação e incerteza.
4. Editor: camada de referência local licenciada, transformação
   no mesmo sistema métrico X/Z, pontos de controle e residual,
   alternância de camada, exportação JSON com proveniência.
5. Cada objeto proposto terá ID, categoria, coordenadas/forma,
   medidas, rotação, fonte, data de observação, incerteza,
   status (observado/estimado/pendente), autorização e revisão PO.
   Só objetos aprovados entram no renderer e nos colisores.

Google Maps/Earth pode servir à consulta conforme termos aplicáveis,
mas não vamos extrair tiles ou vetorizar para o jogo sem autorização.
Ortofotos antigas não confirmam posição atual de bancos/árvores.
Nenhum download de imagem, edição do cenário ou envio de e-mail
realizado. Próxima etapa V2.18.2: editor de referências próprio.
