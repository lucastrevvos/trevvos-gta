# V2.15 — Fachadas comerciais (#83)

PO autorizou continuar; CI V2.14 #49839430680 concluída com sucesso.

- 43 edifícios completos preservados; 23 têm classificação comercial,
  varejo ou banco de acordo com tags do snapshot OSM. As 37 geometrias
  parciais continuam fora da renderização e protegidas pelos colisores.
- Frente inferida por proximidade e orientação em relação às vias
  conhecidas, não por levantamento de entradas. Quando não há frente
  plausível, mantém-se a composição genérica.
- Vitrines e acessos estilizados, caixilhos, painéis, frisos, contraste
  de vidro, peitoris e molduras. São overlays sobre paredes sólidas,
  sem logotipos ou ocupação atual afirmada; sem interiores.
- Detalhes em relevo de até 8,8 cm a partir da face, sem alterar
  footprint, altura, posição, fundação ou colisores. Um mesh por
  prédio, material compartilhado por versão. Catedral e Palácio
  preservados sem alteração de geometria.
- Preview permite comparar V2.14 e V2.15 na mesma câmera; versão
  anterior carregada apenas sob demanda. Inspeção aproxima a face
  comercial inferida. Testes de invariantes e capturas Chromium.
- Entradas não são funcionais; fundações dos edifícios genéricos
  permanecem como estavam. Aparência e orientação exigem homologação.
  Não houve teste de GPU local nem verificação fotográfica individual.
- Próxima etapa: V2.16 mobilidade urbana. Sem expansão ou merge.
