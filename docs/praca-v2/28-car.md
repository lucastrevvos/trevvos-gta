# V2.19 — Primeiro carro controlável (#107)

## Homologação anterior

O PO validou a revisão artística V2.18.9 e autorizou seguir com o
roadmap. A aquisição de coordenadas municipais permanece aberta.
Pavimento aprovado na CI 49857876491. Figueira e iluminação ainda
em validação na consulta inicial. Homologação humana não substitui CI.

## Carro

Compacto original estilizado de aproximadamente 3,6 × 1,7 m.
Posição inicial experimental selecionada nas vias OSM com superfície
mapeada e largura suficiente, longe da posição inicial do jogador,
com verificação de obstáculos e declive. Se não houver candidato,
a exploração segue sem carro. Não representa vaga real.
Marcador azul no minimapa; caminhar até o carro e pressionar E ou
Entrar no carro. Entrada requer proximidade, repouso e acesso livre.
W acelera, S freia, A/D esterçam, Shift+S dá ré, E freia e sai.
Velocidade nominal limitada a 8,33 m/s (~30 km/h); ré 2 m/s.
Câmera externa; avatar oculto ao dirigir. Rodas giram e esterçam.

A física é cinemática simplificada reaproveitando o integrador de
mobilidade. Círculo conservador de raio 2,05 m; não há suspensão,
motor, câmbio, danos ou interior. A circulação usa amostragem
conservadora da cobertura viária e exclui áreas da praça, vias
pedonais e acessos explicitamente restritos. Larguras estimadas,
sem garantia de mão única, faixas, regras locais ou permissões
de trânsito. Pode limitar curvas estreitas. Carro estacionado
participa dos colisores de caminhada e outros veículos e da
evitação por NPCs. Não há tráfego automático.

Testes unitários de estacionamento, restrição, cinemática, entrada,
saída e escala escritos. Smoke Chromium valida marcador e bloqueio
de entrada distante, não a condução completa por teclado.
CI e homologação jogável pendentes. Sem merge.
