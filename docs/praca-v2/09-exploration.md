# V2.08 — Exploração a pé (#69)

Continuação autorizada após V2.07 CI 49739255938 verde; sem merge.
Nova rota /praca-xv-v2/explore, ligada à /preview. Planta, terreno,
preview, Graphics Lab e MapLibre mantidos. A composição em src/app
reutiliza player, physics, StaticSpatialIndex, input, câmera, game loop,
loader do humano tevy CC0 e fallback original MIT, clipes existentes.
Sem novo rig, dependência, veículo, NPC ou serviço.

WASD/setas e Shift; arraste/roda controlam terceira pessoa. Câmera livre
pausa a simulação e conserva posição; botão Controlar personagem retoma.
Foco explícito no canvas, blur/aba oculta limpam input e pausam,
context loss aborta o loader/loop, descarte de avatar/recursos próprios.
HUD de distância, velocidade, estado de animação, colisão e CPU/FPS
observados (não garantia de desempenho, CPU render não é GPU).

120 Hz, 1,5/4,5 m/s, raio 0,32 m, altura visual 1,75 m.
Spawn na junção OSM way/673892325/326 (6.7824,23.7805) com validação de
obstáculos e aproximação ao norte. Superfície é DEM triangulado da V2,
não alturas de ruas medidas. Paving visual 4,5 cm e jardins 2,5 cm
não alteram a superfície física; clearance 3 cm. Pequena discrepância
visual dos pés é dívida. Guardas 1 m dentro do recorte DEM, todos os
polígonos OSM de edifícios (inclusive os parciais sem render), equipamentos
e memorial, pedestais estimados e troncos. A Figueira usa envelope
conservador de 4,85 m das raízes modeladas, não inventário de raízes.
Sem cerca cadastrada, jardins não são obstáculos. Não afirmar que todos
os obstáculos reais são representados. Câmera reaproveitada com raycast
de volumes sólidos/galhos (sem folhas instanciadas).
 
Testes de posição, movimento, corrida, colisão contínua e limites,
Playwright com teclado real, câmera livre/retorno e capturas.
Não houve benchmark em hardware do PO nem inspeção visual local.
A validação de CI e percurso humano são gates; qualidade do avatar
continua com as ressalvas anteriores. Integração final fica fora do escopo.

## Correção após CI 49741491304
Build, testes unitários e captura artística passaram; movimento no Chromium
SwiftShader falhou (0,11 m em vez de >1 m em 45 s). Hipótese: renderização
contínua cara, intervalos >250 ms causam a parada prevista da física.
Não alteramos 120 Hz, teto de delta, velocidades ou asserts de deslocamento.
Perfil equilibrado limita DPR a 1 e sombras a 1024; leve usa DPR 0,55, sem
sombras e 25% das instâncias de folhas, distribuídas por toda a copa.
Sem antialias MSAA na exploração. O perfil é reversível, não altera o
terreno, os colisores nem a posição. A inspeção original fica inalterada.
Sem preferência explícita, três relatórios consecutivos abaixo de 5 FPS
ativam leve e exibem aviso; escolha manual desativa a adaptação.
O teste usa a opção pública ?quality=low para SwiftShader e registra o
HUD de caminhada/corrida. Reexecução pendente; causa ainda não confirmada.
Não equivale a benchmark em GPU ou aprovação de qualidade artística.
