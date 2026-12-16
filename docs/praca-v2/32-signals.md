# V2.21 — Semáforos e aproximações (#115)

Os cinco nós de semáforo cadastrados no OSM passam a ter fases
experimentais: verde 10 s, amarelo 3 s e vermelho 11 s. Defasagem
de 4 s por nó, relógio de simulação compartilhado com o tráfego.
Ciclos não medidos e não representam programação real. Os postes
existentes preservam suas posições estimadas; cada lente agora tem
material independente e emissão correspondente à fase. O modo
jogável sincroniza as lentes com o minimapa; a inspeção permanece
estática. Sem luzes dinâmicas adicionais.

O vínculo de cada semáforo usa a âncora OSM, não a posição estimada
do poste: somente corredores validados a até 0,6 m do nó e com
aproximação suficiente recebem linha de parada experimental a 3 m
antes do nó. O NPC desacelera para vermelho/amarelo e retoma no verde;
se já passou a linha, prossegue. Obstáculos e outros veículos ainda
limitam a circulação. O jogador continua livre, sem multas ou bloqueio
por sinal. As fases continuam quando o tráfego é desligado, mas o
relógio pausa com a exploração. HUD distingue nós cadastrados de nós
vinculados. Não há programação real, faixas, prioridade legal,
conversões entre vias ou coordenação completa de cruzamentos.

Testes de fases, vínculo espacial, parada/retomada e independência
das lentes escritos. Smoke estendido para verificar os cinco nós e
a existência de vínculo real. CI e homologação pendentes. Sem merge.
Próxima etapa: primeiras missões.
