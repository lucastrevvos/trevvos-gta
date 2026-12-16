# V2.02 — Terreno métrico da Praça XV (#57)

O PO autorizou em 16/12/2026 avançar com os dados disponíveis. A planta V2.01
(PR #56, commit b1d6794, CI 49730126138 verde) continua provisória. Esta branch
empilhada não aprova nem faz merge da anterior. Lacunas de árvores, canteiros,
mobiliário e orientações permanecem abertas.

## Dados e malha
Recorte da grade canônica de scripts/geography/centro-source.json, mesma origem
WGS84 e altitude de origem 13,496 m. Grade X/Z [-116,-156,112,108] m:
58 colunas × 67 linhas = 3.886 amostras; 7.524 triângulos. Cotas de todo o
retângulo (inclui entorno): 6,003215–38,199867 m. Não são extremos medidos
dentro da praça. Escala horizontal/vertical 1:1. Nenhuma amostra alterada;
cada quadrícula de 4 m tem dois triângulos, com consulta de altitude
usando a mesma interpolação triangular. Sem fallback fora da grade.
A fonte é o tile Terrarium z12 já pinado, não um levantamento cadastral.
O espaçamento reamostrado de 4 m não representa resolução ou precisão nativa.
Atribuições existentes e hash do tile preservados em terrain.json.

## Inspeção
/praca-xv-v2/terrain: visualização
Three.js independente, órbita, planta superior, seleção de âncoras e
clique no terreno. Cores topográficas indicam cotas relativas, não materiais
reais. Traçados/footprints OSM são sobrepostos e recortados no domínio;
linhas elevadas 0,18–0,48 m apenas para visibilidade. Pequenas esferas
ocres indicam âncoras de inspeção, não objetos 3D. A grade de 20 m é
referência visual, não superfície física. Sem personagem, pavimentos,
vegetação, volumes urbanos ou física nesta etapa. Não é gráfico final.
Recursos descartados ao desmontar; sem loop permanente de animação.
Nenhum serviço externo em runtime, sem dependências novas.

## Aceite
Teste de reprodução do recorte, preservação de cada vértice, triangulação,
consulta fora de domínio, clipping e linhas. CI executa npm run check.
Não executei localmente nem inspecionei render WebGL; revisão visual
do usuário continua obrigatória. Degraus, muretes e níveis de passeio
não estão resolvidos no DEM. Não alterar cotas para encaixar modelos.
Não avançar V2.03 nem fazer merge sem aceite da etapa 02.
