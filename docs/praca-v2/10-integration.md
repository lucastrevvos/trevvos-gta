# V2.09 — Integração jogável (#71)

PO autorizou prosseguir após V2.08, CI 49742753250: 222 testes e dois
Playwright aprovados. A integração mantém /praca-xv-v2/explore,
perfis gráficos e física a 120 Hz. Não altera mundo, clipes, geografia,
colisores, spawn ou velocidades. Preview, terreno, Graphics Lab e MapLibre
permanecem independentes.

Minimapa norte para cima, recorte DEM 228 × 264 m, polígonos e caminhos OSM.
Posição e orientação vêm do snapshot do jogador (até 4 Hz).
Onze pontos de interesse: Figueira, Catedral, Palácio, banca, floricultura,
memorial e cinco figuras históricas. A seleção realça o ponto e mostra
distância horizontal euclidiana, não percurso, navegação automática ou
garantia de acesso. Edifícios sem modelo são tracejados; seus guardas
físicos foram mantidos. Colisões identificam o elemento OSM quando possível.
A ficha técnica fica reduzida no modo jogável; câmera livre mantém
acesso à inspeção. Link para explorar na planta.

Testes de projeção, heading, âncoras e distâncias; Playwright
preserva asserts de caminhada/corrida, seleciona destino, comprova movimento
do marcador, alterna câmera e captura HUD. Execução pendente.

## Gate de homologação
- Testar perfil equilibrado no notebook do PO, observar FPS, controle,
  colisões e desníveis; usar leve se necessário. SwiftShader não mede GPU real.
- Caminhar da Figueira até os monumentos, banca, Catedral e Palácio,
  retornar sem teleportar; avaliar experiência, proximidade e câmera.
- Canteiros internos, mobiliário e 37 edifícios parcialmente cobertos
  continuam pendentes. Modelos e DEM são aproximações; colisões não representam
  todos os obstáculos reais, inclusive galhos baixos e pisos com degraus.
- A avaliação humana de arte e jogo é obrigatória. Nenhum merge.
