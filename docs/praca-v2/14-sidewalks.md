# V2.13 — Calçadas e meios-fios (#79)

PO autorizou seguir. A V2.12 teve erro TS2571 no teste de máscara,
corrigido no commit c903471 da PR #78. CI não deve ser presumida verde.

- Calçadas provisórias de 1,5 m ao redor das vias veiculares V2.12,
  não em calçadões exclusivamente pedonais. Exclui a máscara da pista
  e polígonos de praça, edifícios, jardins, monumentos e equipamentos.
  Preserva corredores de acesso da Catedral e do Palácio. Não é
  levantamento de passeio; ausência de tags específicas no snapshot.
- Meio-fio de 12 cm, com faces laterais; a altura é compartilhada com
  a física a 120 Hz usando as mesmas células da máscara de arte.
  Não modifica DEM, geometria dos edifícios ou suas colisões.
- Nos nós OSM highway=crossing associados às vias representadas,
  rebaixo provisório para 2 cm. Não há tipo de pintura informado,
  portanto sem faixa zebrada inventada. Não certifica acessibilidade.
- Preview: alternar calçadas e capturar antes/depois; testes unitários
  de cobertura, altura, exclusões, origem das travessias e geometria.
  Smoke Chromium e homologação do PO pendentes. Sem teste local de GPU.
- Próxima etapa: mobiliário urbano. Sem tráfego, expansão ou merge.
