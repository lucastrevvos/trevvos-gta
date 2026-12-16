# V2.16 — Bicicleta experimental (#85)

Reutiliza os módulos bicycle, mobility, bicycleVisual e cyclingPose
já presentes no Graphics Lab, sem alterar o comportamento das sessões antigas.
A integração V2 usa a superfície urbana, limite do recorte e índice
espacial de colisores existentes, com passo físico de 120 Hz.

- Uma bicicleta procedural original MIT é estacionada em posição
  livre próxima do spawn. Não corresponde a uma estação real.
- E (ou botão) monta por proximidade e em repouso; E em movimento
  solicita frenagem e desmontagem segura. Se faltar espaço, permanece
  montado. Bicicleta estacionada tem colisor circular conservador.
- W/↑ pedala; S/↓ freia; A/D ou setas direcionam; Shift+S fornece
  ré assistida de baixa velocidade. Velocidade máxima nominal 6 m/s
  (21,6 km/h). Inclinação, roda, pedais e pose do avatar usam os
  módulos existentes. Câmera e minimapa seguem o jogador.
- HUD informa modo, velocidade em km/h e mensagens de interação;
  minimapa indica a bicicleta estacionada. A posição não é persistida.
- Regressões de montagem, movimento e desmontagem; smoke Playwright
  com teclas reais. CI V2.15 em andamento na abertura; nova CI e
  homologação gráfica da bicicleta pendentes. Sem medição GPU local.
- Simulação simplificada, sem regras de circulação, aluguel, tráfego,
  patinetes ou carros. Não altera cartografia nem expande recorte.
  Nenhum merge.
