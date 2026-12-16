# V2.19.1 — Carro livre e suspensão arcade (#109)

A pedido do PO, o jogador pode sair das ruas, subir guias, cruzar
calçadas e circular pelo terreno aberto da praça. O estacionamento
inicial continua em via mapeada. Não é uma simulação de regras reais
de trânsito. O limite do recorte, edifícios, árvores, monumentos e
outros veículos estacionados continuam bloqueando a passagem.

## Física

Controlador dedicado de carro em passos de 1/120 s, com quatro amostras
de contato com o solo (bitola de 1,48 m, entre-eixos de 2,42 m).
Guia estimada de 12 cm pode ser transposta; degrau acima de 22 cm ou
declive acima de aproximadamente 28° em subida bloqueia o movimento.
Impacto discreto acima de 4,5 cm reduz a velocidade de tração em 35%.
Descidas usam gravidade simplificada e a carroceria responde com
inclinação amortecida; cada roda tem deslocamento visual independente
limitado a 22 cm. Não é um modelo de molas/amortecedores com massas,
deformação, danos ou pneus simulados.

Perfis artísticos de piso, definidos por cobertura OSM/estimada:
- Via: velocidade nominal 30 km/h;
- Calçada/pavimento: 72% (21,6 km/h), menor aceleração/esterço;
- Fora do pavimento: 55% (16,5 km/h), menor aceleração/esterço e maior arrasto.

O piso é estimado, não uma classificação cadastral de grama e terra.
O HUD indica a classe. Bicicleta e patinete continuam no integrador
anterior. Os NPCs não recebem colisores rígidos nem simulação de danos.

## Verificação

CI #108 aprovada (run 49860220852). Testes sintéticos escritos para
subida/descida de guia de 12 cm, bloqueio de degrau alto, diferenças de
aderência, colisão e suspensão independente. A CI desta etapa e a
homologação de condução real no navegador ainda estão pendentes.
Sem merge.
