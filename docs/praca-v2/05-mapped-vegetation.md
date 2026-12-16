# V2.04 — Arborização cadastrada e jardins do entorno (#61)

## Aceite anterior
Homologação do PO 16/12/2026, PR #60 HEAD 0ce45c1: qualidade gráfica 5/10,
Figueira 4/10, pavimento 6/10, fidelidade espacial 7/10. Autorizou seguir com
o estilo atual, com ressalvas. Não é qualidade final ou limite do Three.js.
CI 49733308883 aprovada. Nenhum merge autorizado.

## Escopo
13 árvores além da Figueira, exatamente nos pontos OSM, 3 dentro do polígono
e 10 no entorno. Modelos genéricos, alturas 6,4–8,8 m e copas/galhos estimados,
sem atribuir espécies. As posições são do snapshot, não vistoria em campo.
Geometria de folhas e material compartilhados entre as 13 árvores, 1.200
folhas instanciadas por indivíduo. A Figueira e seu pavimento não foram
alterados. Cinco jardins OSM do entorno recebem material de cobertura verde
recortado ao polígono cadastrado (máscara raster 1024², borda aproximada),
sem afirmar que são gramados medidos. Nenhum novo canteiro interno.
Não houve novas posições inventadas, nem distribuição aleatória de árvores.

A [Prefeitura](https://www.floripa.sc.gov.br/radio/noticia.php?id=86) anunciou
em 22/09/2026 obra iniciada em 21/09, incluindo manejo das outras árvores.
O diagnóstico individual não foi obtido. O estudo florístico parcial de 2026
continua a indicar uma grande lacuna de arborização. A cena não é inventário
completo. A posição dos jardins internos e os apoios da Figueira permanecem
pendentes; não usar a omissão como evidência de ausência real.

## Inspeção
/praca-xv-v2/preview: controle "Mostrar vegetação cadastrada" alterna
V2.03/V2.04 na mesma câmera. Sem novos downloads em runtime ou dependências.
Testes verificam os 13 IDs, âncoras e DEM, recursos compartilhados e máscara.
Chromium captura overview, overview-baseline e perspectivas para comparação.
Sem inspeção visual local nesta revisão; CI e avaliação humana pendentes.
