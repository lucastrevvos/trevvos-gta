# Praça XV — revisão espacial antes da arte (#53)

16/12/2026. O PO rejeitou a composição espacial e solicitou reconstrução do
contexto. A prioridade é posição, escala, orientação e cobertura do inventário,
não efeitos de render. O PR #54 continua experimental.

## Diagnóstico verificável

- O snapshot OSM de 12/12/2026 contém a geometria de way/130549883 e quatro
  pontos de árvores internos (5055011571, 5711754286, 9113972647, 9113972650).
- O [levantamento florístico de Tubbs, Martins e Caddah, 27/04/2026](https://doity.com.br/anais/-orum-Catarinense%20de%20Arborizac%C3%A3o%20Urbana%20e%20VII%20Encontro%20Regional%20Sul/trabalho/516263)
  relata 175 indivíduos e 48 espécies, DAP ≥5 cm, em levantamento de setembro
  de 2025 a março de 2026. Resultado parcial, não lista de coordenadas nem
  contagem atual certificada. Evidência de que quatro pontos não representam
  a massa arbórea real; não distribuir a diferença aleatoriamente.
- A [Prefeitura, 22/09/2026](https://www.floripa.sc.gov.br/radio/noticia.php?id=86)
  informa revitalização iniciada em 21/09/2026, previsão de seis meses e
  substituição das escoras da Figueira. Não presume que já terminou.
- O [GeoPortal oficial](https://redeplanejamento.pmf.sc.gov.br/pt-BR/gestao-territorial/geoportal)
  oferece mapa, downloads e geoserviços. A interface de downloads exige JS;
  nesta revisão não foi possível inspecionar seus layers ou obter um inventário
  de árvores/canteiros com autorização de redistribuição. Fonte a investigar
  junto à Floram/Arboran e aos autores do levantamento, não asset incorporado.

## Intervenção

Summer deixa de renderizar canteiros inferidos a partir de caminhos e de
gerar bancos/postes sem cadastro. O modo convencional preserva a comparação.
Os colisores dos bancos/postes inventados também são removidos no Summer;
nenhum colisor de elemento OSM, suporte da Figueira, DEM ou footprint é movido.
Identidades OSM são expostas nos grupos de monumentos/mobiliário cadastrado.
A planta de conferência no Laboratório usa coordenadas métricas do mesmo
snapshot residente, com links por ID, posição do jogador, norte e escala.

A aparência pode ficar mais esparsa até completar o levantamento. Não
confundir omissão de elemento desconhecido com inexistência no mundo real.
O módulo de inferência anterior continua no histórico de código, mas não
é usado no runtime. Não alterar posições conhecidas para compensar lacunas.

## Próximo critério de aceite

Confrontar a planta com levantamento atual georreferenciado: árvores (troncos,
espécies/porte quando disponíveis), contornos de jardins, bancos, postes,
grades, bustos, acessos e fachadas. Confirmar orientação das entradas
com fotografias orientáveis; não mudar o frontEdge por palpite. Registrar
fonte, data, licença, confiança e geometria de cada correção. Os pontos
atuais da banca/floricultura/posto são OSM, não vistoria de dezembro.
[Inventário anterior](inventory.json) e [planta anterior](map.svg).

CI anterior 49726222062 passou lint/typecheck e 211/212 testes, falhando
no limite adicional de 4 MiB de recursos da região. A retirada da geometria
inferida reduz trabalho e buffers, mas a nova CI deve confirmar o limite,
sem afrouxar o teste. Testes adicionados verificam âncoras, colisores
e ausência de mobiliário inventado. Nenhum novo benchmark ou inspeção
interativa executado nesta revisão; o resultado não é uma praça final.
