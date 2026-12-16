# V2.18.8 — Iluminação e sombras (#105)

## Entrega

Quatro perfis selecionáveis na inspeção e exploração:
- Dia de verão: iluminação padrão, céu claro, exposição moderada.
- Manhã: luz mais quente de leste.
- Fim de tarde: luz mais quente de oeste e sombras alongadas.
- Comparar V2.18.7: posição de luz, cores, exposição e área de sombra anteriores.

A direção solar é calculada aproximadamente para a latitude da praça
(-27,5975°), declinação de -23,44° e horas solares locais 8, 11 e 17.
Não equivale a horário civil, previsão meteorológica ou levantamento
fotométrico. As intensidades, cores do céu/solo e névoa são artísticas.

O sol mantém a âncora de mira anterior. A área ortográfica da sombra
passa de 70 m para 176–200 m de lado, buscando cobrir uma parcela maior
da praça. A resolução permanece 1024 na exploração e 2048 na inspeção;
isso reduz a resolução espacial por metro em troca de cobertura.
O modo leve continua sem sombras. Sem novos focos de luz nos postes,
sem ciclo automático, sem alterações em colisores, geografia, NPCs
ou física. Nenhum merge.

## Validação

Testes unitários de direção solar, mudanças reversíveis de atmosfera,
exposição e orçamento de sombra. Smoke Chromium com capturas dos
quatro perfis na mesma câmera. Testes escritos, execução CI e aprovação
visual pendentes. A CI do mobiliário foi aprovada (49856450845).
A Figueira e o pavimento ainda estavam em validação no início desta
etapa. Não há medição de FPS ou inspeção visual local nesta entrega.

Próxima etapa: revisão artística integrada, comparação com o estado
anterior e homologação do usuário antes de avançar o mapa.
