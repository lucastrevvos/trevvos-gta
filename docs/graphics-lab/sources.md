# Graphics Lab — fontes, direitos e fidelidade

Investigação em 12/12/2026 UTC (11/12 em Florianópolis). Não foi criada conta,
contratado serviço ou comprado asset. Os endereços e condições foram verificados
nas fontes primárias; isso não transforma o protótipo em levantamento cadastral.

## Dados usados

| Fonte | Disponibilidade / armazenamento | Precisão e uso nesta entrega |
| --- | --- | --- |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | API pública; extrato versionado em `public/data/graphics-lab/praca-xv.json`, ODbL 1.0 | Footprints, eixos de vias/caminhos, áreas, árvores, monumentos e estabelecimentos. Qualidade/atualidade variam por feição; não houve levantamento de campo. |
| [Mapzen/Tilezen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) | Um PNG Terrarium público; somente a grade reamostrada é distribuída em `terrain.json` | DEM global compilado, fonte-base regional grosseira, não MDT municipal de 1 m. Não reproduz degraus nem garante terreno livre de artefatos urbanos. |
| [Three.js](https://threejs.org/) e Trevvos Citizen | Dependência existente MIT; GLB original local e gerador reproduzível | Avatar 1,75 m; geometria/artes originais. Texturas urbanas são geradas por código próprio, sem fotografia ou packs externos. |

O extrato OSM cobre **-48.5517,-27.5993,-48.5474,-27.5957**, aproximadamente
425 × 399 m, e contém 813 feições selecionadas, incluindo 240 edificações e quatro
partes de edificações. IDs e versões são preservados. Contatos, nomes/IDs de
contribuidores e tags alheias ao cenário foram removidos. A data do snapshot não
significa que cada estabelecimento ou edifício tenha sido vistoriado nessa data.

OSM permite uso comercial, cópia e adaptação com atribuição; a redistribuição da
base derivada mantém ODbL. O JSON editável fica disponível junto do jogo e inclui
origem, bbox, captura e SHA-256 do input. Preserve os avisos e ofereça a base
derivada ao redistribuí-la. Código/modelos artísticos têm licenças separadas;
ver [FAQ da OSMF](https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ)
e [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

O PNG de relevo utilizado é
`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/1495/2374.png`.
Decodificamos Terrarium e reamostramos uma grade 17×17 por interpolação bilinear.
Os valores publicados variam de 5 a 40,001 m; não se deve inferir precisão
milimétrica das casas decimais. A referência vertical acompanha o DEM, sem
conversão geoidal/ellipsoidal certificada. O PNG não fornece linhagem por pixel.
As fontes globais e seus direitos são descritos no
[registro de atribuição do Tilezen](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
SRTM/GMTED2010 da USGS e ETOPO1 da NOAA aparecem nessa composição; mantemos os
créditos e as referências regionais no [aviso distribuído](../../public/data/graphics-lab/LICENSE.txt).
O [catálogo USGS de SRTM](https://data.usgs.gov/datacatalog/data/USGS%3AEROS5e83a3ee1af480c5)
identifica distribuição aberta/domínio público. A grade não é uma topografia
atualizada de calçadas, árvores e prédios de Florianópolis.

## Fontes investigadas, não incorporadas ao Lab

**OpenFreeMap.** Continua na prova de conceito MapLibre. O Lab não extrai tiles,
texturas ou geometrias desse serviço em runtime. A fonte permite uso comercial
com créditos OpenMapTiles/OSM. Os [termos atuais](https://openfreemap.org/tos/)
permitem downloads offline por ação do usuário limitados a 3.000 tiles/50 MB,
quatro requisições paralelas e User-Agent identificável; outros casos exigem
contato com o provedor. Não foi feito download offline de tiles OpenFreeMap para
este recorte. [Fonte e atribuição](https://openfreemap.org/).

**GeoPortal oficial de Florianópolis.** O [portal](https://geoportal.pmf.sc.gov.br/)
respondeu por HTTP, e o serviço público
`https://geofloripa.pmf.sc.gov.br/geoserver/Geoportal/ows?service=WFS&version=2.0.0&request=GetCapabilities`
retornou catálogo sem autenticação. Foram identificadas `Geoportal:cad_edificacao`
(cadastro de edificações, metadado de 21/08/2020), `Geoportal:alt_cn` (altimetria,
mesma data), logradouros e vegetação. CRS declarado: EPSG:31982. A precisão
posicional/vertical aplicável a este recorte não foi estabelecida pelo catálogo.

O serviço declara Fees/AccessConstraints `NONE`; isso descreve acesso ao serviço,
sem estabelecer por si uma licença explícita para redistribuição comercial de
cada camada. O [tutorial municipal](https://strapi.redeplanejamento.pmf.sc.gov.br/uploads/Tutorial_Geoservicos_Geo_Portal_mai2024_ac6256cc9e.pdf)
descreve WFS, WMS e WCS. Os [termos encontrados](https://strapi.redeplanejamento.pmf.sc.gov.br/uploads/GEOFLORIPA_Termo_uso_pol_privacidade_form_edicao_2025_b20547290f.pdf)
tratam do Sistema GeoFloripa e gestão de usuários; não foram assumidos como uma
licença aberta específica dessas bases. **Não copiamos nem redistribuímos essas
camadas.** Próxima curadoria: metadados/termo de uso por camada, licença comercial,
época e acurácia, transformação de CRS e autorização de redistribuição antes de
substituir a geometria. Não afirmamos que o uso seja proibido, apenas que essa
permissão não ficou estabelecida para este pacote.

**MDT estadual de 1 m / UDESC–GeoLab.** A
[página do produto](https://geolab.faed.udesc.br/index.php/downloads/download-mdt)
descreve uso público, privado e comercial com crédito Governo de Santa Catarina –
IDESC/SEPLAN. O acesso às folhas exige autenticação. Não criamos conta nem baixamos
o produto; não inferimos autorização de redistribuição de arquivos brutos a partir
da permissão de gerar derivados. É candidato para maior fidelidade após conferir
os termos dos arquivos, época, referência vertical e cobertura local. Resolução de
1 m ou armazenamento em centímetros não equivale a acurácia centimétrica.

**SRTM global direto.** A [USGS](https://www.usgs.gov/faqs/where-can-i-get-global-elevation-data)
descreve SRTM de 1 arco-segundo (~30 m), com acesso por ferramentas que exigem
cadastro gratuito. Não baixamos mosaicos grandes/continente. A grade compilada já
disponível foi suficiente para avaliar pipeline e colisão com solo nesta etapa;
seus limites ficam explícitos.

## O que é real, estimado ou artístico

| Elemento | Preservado | Limitação / representação |
| --- | --- | --- |
| Ruas e caminhos | Eixos OSM, orientação e distâncias | Larguras tagueadas quando válidas; demais larguras e calçadas paralelas são estimadas. Interseções não têm engenharia viária detalhada. |
| Edificações | Rings/holes, posição, dimensões e partes presentes no extrato | `height` tem prioridade; níveis × 3 m quando faltam alturas; fallback de 9 m, ou 20 m para a catedral. Tags não são medições verificadas. |
| Palácio Cruz e Sousa | Footprint `way/150819853`, altura tagueada de 10 m e cor rosa | Fachada, ornamentos e telhado são simplificações artísticas, não levantamento histórico. |
| Praças/áreas verdes | Polígonos e classe/superfície OSM | Pavimentação usa textura original aproximada; não reproduz o mosaico português real. |
| Árvores | Posições OSM, incluindo Velha Figueira `node/5711754286` | Altura, tronco e copa são volumes estimados; nenhuma fotogrametria. |
| Monumentos | Pontos/footprints e nomes OSM, como Victor Meirelles | Bustos/obelisco são formas originais aproximadas, sem retrato ou réplica escultórica fiel. |
| Mobiliário | Quando cadastrado, coordenada OSM | O snapshot não cadastra bancos/postes na praça. Até seis conjuntos de composição são colocados junto a caminhos reais, identificados como artísticos (`art/*`). |
| Estabelecimentos | Coordenadas, categoria e nome presentes no OSM | Pontos no minimapa e indicação de proximidade; sem validar operação atual, fachada comercial, logo, Instagram ou parceria. |
| Relevo | Grade real compilada | DEM grosseiro reamostrado; a posição do jogador consulta a mesma superfície desenhada. Calçadas acrescentam altura estimada. |
| Iluminação/material | Unidades métricas, PBR e sombras Three.js | Sol de estudo fixo, materiais/cores/texturas artísticos. Sem horário ou clima real. |

Nenhuma rua ou footprint urbano fictício é acrescentado. A geração de aparência
não deve ser confundida com captura arquitetônica fiel. Cada prédio conserva ID,
âncora geográfica e classificação da altura; um modelo mais fiel pode substituir
seu visual sem recalcular latitude/longitude. Ver [arquitetura](architecture.md).

## Atualização explícita do snapshot

Os arquivos versionados bastam para executar o jogo; não há download geográfico
em runtime no Lab. Para atualizar este mesmo recorte (Python 3, somente stdlib):

```powershell
$headers = @{ 'User-Agent' = 'TrevvosGraphicsLab/0.1 (github.com/lucastrevvos/trevvos-gta)' }
Invoke-WebRequest 'https://api.openstreetmap.org/api/0.6/map?bbox=-48.5517,-27.5993,-48.5474,-27.5957' -Headers $headers -OutFile "$env:TEMP/trevvos-praca-xv.osm"
Invoke-WebRequest 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/1495/2374.png' -Headers $headers -OutFile "$env:TEMP/trevvos-terrain.png"
python scripts/geography/import_praca_xv.py "$env:TEMP/trevvos-praca-xv.osm" "$env:TEMP/trevvos-terrain.png"
npm run check
```

São duas requisições delimitadas, não coleta da cidade inteira. Revise o diff,
licenças, topologia, dados omitidos e QA visual antes de publicar novo extrato.
O script costura multipolígonos simples, conserva holes e não inventa rings
quando a relação está incompleta. Casos não suportados exigem curadoria.
