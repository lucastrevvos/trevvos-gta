# V2.19.2 — Ajuste de velocidade (#111)

PO aprovou V2.19.1 e solicitou maior velocidade. Novos parâmetros
arcade: 80 km/h em via, 52 km/h em calçada/pavimento, 36 km/h fora
do pavimento. Aceleração 4,5 m/s², frenagem 9 m/s², ré mantida
em 2 m/s. Ao entrar em superfície mais lenta, desacelera até o
limite nominal. Esterço limitado pela velocidade e aderência,
com resposta mais suave em alta velocidade. Suspensão, guias,
colisores e estacionamento inicial preservados. A velocidade é
parâmetro do jogo, não indicação legal de trânsito.

Testes de alta velocidade, frenagem, transição e colisão escritos.
O recorte atual pode não oferecer reta suficiente para atingir
a máxima. Sem alteração nos demais veículos. CI e homologação
deste ajuste pendentes. Próxima etapa: tráfego NPC. Sem merge.
