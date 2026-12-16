# V2.14 — Mobiliário urbano verificável (#81)

O PO aprovou avançar após as calçadas. No snapshot OSM pinado há cinco
nós highway=traffic_signals, sem coordenadas de bancos, lixeiras ou
postes de iluminação. Não se trata de inventário completo da praça.

- Os cinco nós originais permanecem intactos. O suporte físico não é
  necessariamente a coordenada do nó viário: candidatos laterais
  determinísticos são selecionados nas calçadas estimadas V2.13, fora
  dos rebaixamentos, praça, jardins, footprints e obstáculos existentes.
  Se não houver posição segura, o nó permanece sem modelo. O preview
  informa a quantidade efetivamente representada / cinco.
- Geometria e orientação são estimativas estilizadas. Cada suporte
  representado tem base de raio 0,15 m, altura aproximada 3,25 m e
  colisor circular correspondente. Câmera usa os meshes; lentes
  estáticas sem fase de trânsito ou simulação de controle.
- Recursos compartilhados entre modelos. Altura segue a física
  da superfície urbana; DEM, geometria OSM e acessos preservados.
- Testes: identidade cartográfica, posição e suporte, colisor e
  comparação Chromium antes/depois. CI e homologação pendentes.
- Próxima etapa proposta V2.15: fachadas comerciais. Bancos, lixeiras,
  iluminação e placas ficam pendentes de levantamento geográfico
  verificável; não foram inventados. Sem expansão ou merge.
