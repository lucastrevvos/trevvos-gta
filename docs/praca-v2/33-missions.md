# V2.22 — Primeiras missões (#117)

Três roteiros opcionais: Conheça a Figueira (100 XP), Memórias da
praça (150 XP, dois monumentos) e Rota do patrimônio (250 XP, Palácio
e Catedral). A disponibilidade de cada roteiro depende de todos os
seus pontos de chegada terem suporte validado. Os destinos usam
amostras de caminhos públicos OSM a até 40 m das âncoras, fora dos
colisores e com um trecho adjacente caminhável. Não afirmamos
acessibilidade real ou uma rota completa entre esses pontos.
Não há entrada nos edifícios.

Escolher missão, seguir o marcador dourado no chão e no minimapa.
Chegar a pé, apoiado no terreno, a até 2,5 m do ponto, com velocidade
até 0,6 m/s por 0,5 s. Objetivos sequenciais; uma missão ativa por
vez. Cancelamento sem prêmio, exploração livre sempre disponível.

XP fictício, nível 1 + piso(XP/150). Conclusões únicas persistidas
em localStorage, chave trevvos.praca-xv.missions.v1, versão 1,
sem conta, rede ou dinheiro real. Ao recarregar, somente as conclusões
são recuperadas; missão em andamento é descartada. Falhas de
armazenamento mantêm a sessão em memória. Nenhuma integração KM One.

Testes unitários de pontos, sequência, conclusão única, persistência
e cancelamento escritos; smoke de início e cancelamento integrado.
CI e homologação pendentes; não houve teste visual local ou merge.
CI da velocidade aprovada (49863476591). Próxima: KM One experimental.
