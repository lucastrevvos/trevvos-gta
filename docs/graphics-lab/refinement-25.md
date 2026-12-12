# Praça XV — identidade arquitetônica e ambiente urbano (#25)

O PO homologou #23/PR #24 no Playtest #006, 14/14 e nota gráfica 7/10, e aprovou
Three.js independente como direção do produto. Este refinamento mantém o recorte,
as coordenadas e a prova MapLibre; não expande a cidade nem adiciona sistemas de jogo.
O novo resultado ainda depende de homologação própria.

## Referências visuais e direitos

Pesquisa e inspeção visual em 11/12/2026 (Florianópolis). Fotografias foram
consultadas para reconhecer formas, materiais e silhuetas. **Nenhuma fotografia
foi incluída no repositório, usada como textura, decal, fotogrametria ou traçada.**
Licença de reprodução dessas fotografias não foi presumida. Links são referências,
não licença de assets do jogo. Modelos e mapas de material são originais, MIT,
conforme [aviso distribuído](../../public/data/graphics-lab/LICENSE.txt).

| Marco | Referência consultada | Observação que orientou o modelo |
| --- | --- | --- |
| Catedral Metropolitana | [Site oficial, fotografia das torres](https://www.catedralflorianopolis.org.br/), [história da Catedral](https://www.catedralflorianopolis.org.br/quem-somos), [fotografia frontal de contexto](https://destinoflorianopolis.com.br/catedral-metropolitana/) | Fachada amarela com molduras claras; duas torres/lanternas, coberturas curvas e cruzes; relógio central, balaustrada e três pórticos. A história oficial descreve as reformas e alpendres neoclássicos. |
| Palácio Cruz e Sousa | [Fotografia de fachada, Nomades](https://www.nomades.com/pt/florianopolis/city-tour-florianopolis-id668), [acervo iconográfico estadual](https://acervo.arquivopublico.sc.gov.br/index.php/museus?sf_culture=pt_BR), [publicação acadêmica UFSC com vista externa](https://periodicos.ufsc.br/index.php/ilha/article/download/2175-8034.2018v20n2p27/38403) | Cor rosada, dois pavimentos, pilastras, vãos em arco, cornijas, sacadas e balaustradas. Não foram copiadas esculturas, brasões ou fotografias de ornamentos. |
| Velha Figueira | [ManTAU/Ivoti, fotografia da Figueira](https://mantau-ivoti.quadrat.bio.br/061-importancia-do-planejamento/), [fotografia de contexto](https://likefloripa.com/figueira-centenaria-ou-velha-figueira-de-florianopolis/), [registro municipal de análise dos galhos](https://devportal.pmf.sc.gov.br/radio/index.php?ano=2022&p=2) | Raízes e troncos entrelaçados, galhos baixos e largos, copa horizontal, apoios metálicos e cercamento permeável. Não é reconstrução botânica nem diagnóstico da árvore atual. |

Não há novo asset de terceiros, compra ou dependência. O avatar GLB original e
gerador permanecem inalterados. Three.js/addons continuam MIT. As referências
históricas/visuais não garantem o estado de pintura ou poda no dia da homologação.

## O que permanece real e o que é aproximação

`praca-xv.json` e `terrain.json` são os mesmos snapshots da #23, sem nova coleta,
sem ampliar bbox e sem incorporar camadas municipais/estaduais. Permanecem as
obrigações ODbL e créditos DEM descritos em [fontes](sources.md).

- **Palácio — `way/150819853`:** footprint, posição, orientação e dois pavimentos
  OSM preservados. A tag de altura de 10 m orienta o envelope total; a parede
  inferior passa a reservar espaço para cornijas/balaustradas no mesmo envelope
  aproximado. Ornamento central pode ultrapassá-lo em cerca de 11 cm; isso não é
  medição. Vãos, ritmos, balcões e urnas são simplificações próprias. Urnas abstratas
  substituem a pretensão de reproduzir estátuas alegóricas sem dados suficientes.
- **Catedral — `way/131337293`:** footprint e orientação da borda frontal OSM
  preservados. Não há altura levantada no snapshot: nave de 12 m e torres em torno
  de 27 m são parâmetros visuais estimados, identificados na interface/metadados.
  Pórticos, torre octogonal simplificada, relógio original e telhado de duas águas
  tornam a silhueta reconhecível. Sem interiores, escadaria histórica detalhada,
  reprodução de cantaria, brasões ou esculturas. Não afirmar precisão de fachadas.
- **Figueira — `node/5711754286`:** mesmo ponto geográfico. Raízes, galhos, copa,
  cerca e nove apoios têm dimensões/disposição estimadas a partir da silhueta,
  não de levantamento. O modelo reserva aproximadamente 3,6 m de raio na base;
  collider de 3,65 m acompanha raízes/cercamento, e círculos pequenos protegem os
  apoios. Número de apoios no modelo não é inventário da árvore real.
- **Entorno:** molduras, soleiras, portas, venezianas, cornijas e pequenos toldos
  artísticos em edifícios baixos a até 100 m da origem. Ritmo determinístico por
  ID, sem inventar novas parcelas/ruas. Edifícios altos permanecem simplificados.
- **Piso:** estudo original de pedras claras/escuras com faixas sinuosas, juntas
  e microvariação. Evoca pavimento português, sem reproduzir os desenhos históricos
  exatos da Praça XV. As calçadas ganham faces verticais de meio-fio (~12–18 cm),
  preservando as mesmas larguras/superfícies aproximadas e o traçado OSM.
- **Vegetação/mobiliário:** copas instanciadas com variação e recorte alpha,
  material de casca original, ripas e braços de banco, base e globos de postes.
  Os seis conjuntos de composição anteriores conservam posições; o collider do
  poste passa a 26 cm para cobrir a base nova, e o do banco é preservado.
  Não são cadastro de mobiliário municipal. Posições das demais árvores continuam OSM.

## Decisões de implementação

`landmarks.ts` conhece apenas os três IDs e constrói decoração em metros sobre
âncoras existentes. `facadeFrame` obtém eixo e normal de bordas OSM; não substitui
o footprint por retângulo genérico. A catedral mantém o corpo extrudado do polígono,
com telhado/silhueta simplificados. Palácio mantém também reentrâncias.

`urbanGeometry.ts` coleta primitives/curvas e as transforma em batches estáticos
por material. Matrizes das fachadas são aplicadas antes da fusão. Geometrias
intermediárias são liberadas; materiais pertencem à sessão e são descartados
deduplicadamente. Cada marco usa poucos meshes, em vez de um por ornamento.
`urbanDetails.ts` separa detalhes do entorno e mobiliário. Não há engine nova.

Materiais MeshStandard/PBR: reboco sem grade cartográfica, vidro escuro estilizado,
madeira/casca com fibra, telha, pavimento, roughness e bump. Todas as texturas são
DataTextures originais de 256×256, com mipmaps/filtragem e atribuição própria.
Folhas usam alpha test, sem transparência ordenada; a geometria das copas é
instanciada, com cores e escalas determinísticas. Há custo de fill/shadow; os
benchmarks registram esse aumento, sem prometer que polígonos extras sejam gratuitos.

Sol, exposição, ambiente e perfis mantêm os valores da #23 para comparação justa.
O refinamento de sombras vem das novas silhuetas, folhas recortadas, cornijas e
materiais. Não se acrescentou pós-processamento, HDR baixado, luz por poste,
física, LOD ou compressão sem necessidade medida. Perfis leve/equilibrado/alto e
controle solar permanecem; perfil leve evita shadow pass.

Controle, velocidades, limites, normalização diagonal, terreno e loop não mudam.
Novos obstáculos baixos da Figueira e bases dos postes exigiram ajuste de colliders.
As novas geometrias opacas dos marcos participam do raycast de câmera. Colisões
de prédio continuam pelo footprint, sem interiores. O DEM grosseiro e as rampas
urbanas aproximadas são limitações herdadas, não corrigidas com topografia inventada.

`referenceViews.ts` contém quatro posições/câmeras fixas. O seletor de observação
reinicia a sessão naquela vista e conserva a caminhada; URL desconhecida volta ao
início. Esses pontos são de inspeção, não teleporte/economia/rota de missões.
O script de captura registra pose, coordenadas, SHA do preset e backend. Consulte
[comparação visual, benchmarks e roteiro](../playtests/issue-25.md).
