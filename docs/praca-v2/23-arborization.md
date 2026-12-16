# V2.18.4 — Arborização detalhada (#97)

Enquanto a Prefeitura responde à solicitação do PO, aprimoramos os
13 exemplares genéricos já cadastrados no recorte, com copas internas
de baixo custo, folhas maiores e variação de porte. Coordenadas OSM
e raízes/colisores existentes permanecem intactos. Alturas, diâmetros
e espécies continuam não medidos; aparência estilizada. A Figueira
não foi modificada nesta etapa.

Na inspeção /praca-xv-v2/preview, importar JSON do editor com
árvores ou palmeiras observadas e fonte autorizada, altura e diâmetro
de copa (campo largura). Selecionar individualmente. A revisão bloqueia
estimativas, origem Google Maps/Earth/Street View não autorizada,
medidas ausentes e posições fora da praça ou dentro de edifícios.
Avisos de duplicidade OSM e incerteza exigem revisão humana. Prévia
não é aprovação de posição, publicação, colisor ou espécie.
O JSON anteriormente fornecido com uma árvore estimada e sem
calibração não foi incorporado. Não criar 171 árvores fictícias para
atingir a contagem preliminar de 175 indivíduos do estudo de 2026.

CI anterior #96: checks concluídos, quatro smokes de exploração
falharam (distância ou movimento insuficiente). Foi limitado o
delta V2 a 0,2 s em quadros lentos; isso evita descarte integral
do passo e pode desacelerar a simulação sob carga extrema, sem
reproduzir atraso acumulado. Não afirma correção confirmada; nova
CI precisa validar, sem remover os testes. Testes unitários e smoke
de prévia usam geometrias sintéticas. Nenhuma medição GPU local.
Sem merge. Próxima etapa: mobiliário urbano, sem inventar âncoras.
