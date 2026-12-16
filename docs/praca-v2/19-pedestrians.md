# V2.18 — Pedestres simulados (#89)

PO autorizou continuar. CI V2.17 concluída com sucesso no run
49845461643. A CI isolada V2.15 teve falha no smoke de corrida; a
versão integrada V2.17 passou, sem declarar o run anterior aprovado.

- Grafo métrico local de caminhos públicos OSM (footway, path,
  pedestrian) e segmentos de calçada estimada V2.13. Verifica
  terreno, limites e colisores. Conexões inferidas entre calçadas
  exigem suporte contínuo da máscara, não inventam travessias.
  Escadas não modeladas como rotas. Não é rede certificada.
- População e planejamento reutilizados do Graphics Lab, com
  destinos públicos e objetivos de passeio. Pedestres caminham,
  observam, aguardam e cedem ao jogador e veículos estacionados.
  Não há colisão física rígida com NPCs nem simulação de tráfego.
- Humanoides procedurais originais, renderização instanciada, sem
  um mixer por NPC. Até 16 ativos no perfil equilibrado, alvo
  8 no leve; densidade ajustável. Contagens simuladas, não reais.
- Controle no HUD para ligar/desligar, densidade e diagnósticos
  de população, movimento e grafo. Se o avatar NPC não carregar,
  exploração permanece disponível. NPCs param com a câmera livre.
- Teste de suporte, rotas e ciclo de população; smoke Chromium
  dedicado. Cenários anteriores isolam os NPCs via pedestrians=off.
  CI V2.18 e homologação visual pendentes; sem medição GPU local.
- Não adiciona carros, semáforos funcionais, aluguel ou missões.
  Nenhum merge.
