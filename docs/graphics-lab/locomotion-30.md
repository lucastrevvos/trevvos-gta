# Locomoção e contato — issue #30

O Playtest #008 aprovou 13/14 critérios, com ressalvas para caminhada e rosto.
O PR #28 foi integrado depois de confirmar a CI. A dívida artística permanece
na #29, em Backlog. Esta entrega altera a física do Lab, sem retocar GLB, texturas,
clipes, geografia ou arquitetura. A prova MapLibre continua independente.

## Decisão: evoluir o controlador cinemático

Foi consultada a documentação primária do
[controlador de personagem do Rapier, JavaScript 0.21](https://rapier.rs/docs/user_guides/javascript/character_controller/).
Ele fornece consultas de colisão, move-and-slide, autostep e snap de chão; a
gravidade ainda exige um deslocamento fornecido pela aplicação. Seria uma opção
apropriada para geometria volumétrica, plataformas móveis e corpos dinâmicos.

Neste recorte, os obstáculos já são footprints estáticos e o piso é uma função de
altura, sem túneis ou pavimentos sobrepostos. Optamos por colisão contínua 2,5D,
contato vertical e integração fixa. Isso reutiliza os mesmos dados e evita uma
dependência WASM, um segundo mundo de colisores e inicialização/descarte adicionais.
Não afirmamos equivalência com um motor de corpos rígidos. Reavaliar Rapier quando
uma entrega exigir corpos móveis, múltiplos pisos/overhangs ou interação dinâmica;
veículos e esses recursos não foram implementados agora.

## Responsabilidades

- `input.ts`: teclado relativo à câmera, aliases, foco/visibilidade e órbita.
- `player.ts`: estado de velocidade, alvo, aceleração, acumulador, contato e
  atualização métrica. Não importa Three.js, React ou MapLibre.
- `physics.ts`: sweeps de círculo contra segmentos/vértices/círculos e planos
  dos limites; resolve tempo de impacto e projeção tangencial.
- `world.ts`: mantém os mesmos obstáculos e oferece altura do piso existente e
  gradiente do DEM separadamente. Não decide aceleração nem animações.
- `characterVisual.ts`: recebe distância/velocidade efetivas, direção e estado;
  não controla a simulação. Mantém Mixer, clipes e fallback da #27.
- `session.ts`: conecta esses contratos e mede CPU da chamada de simulação,
  antes de animação, câmera e render. React recebe snapshots a aproximadamente
  4 Hz; não participa dos 120 passos físicos/s.

Não há classe de veículo, motor genérico, personalização nem novos pacotes npm.

## Parâmetros e comportamento

Parâmetros editáveis em `PLAYER_CONFIG`, em metros/segundos:

| Parâmetro | Valor | Efeito |
| --- | ---: | --- |
| Caminhada / corrida máximas | 1,5 / 4,5 m/s | Limites preservados; desacelerar de corrida é gradual |
| Aceleração | 6 m/s² | Cerca de 0,25 s até andar e 0,75 s até correr, em plano |
| Frenagem | 9 m/s² | Cerca de 0,5 s para parar da corrida; aproximadamente 1,1 m |
| Mudança/reversão de direção | 10 m/s² | Limita mudança do vetor; freia antes de inverter |
| Passo fixo | 1/120 s | Acumulador conserva o tempo entre frames |
| Intervalo máximo aceito | 0,25 s | Até 30 passos; intervalo maior limpa impulso e descarta atraso |
| Raio do corpo | 0,32 m | Mesmo envelope horizontal anterior |
| Margem horizontal de impacto | 0,0001 m | Evita recontato numérico; não amplia footprints |
| Inclinação máxima de subida | 40° | Acima disso bloqueia subida e permite contornar pela tangente |
| Degrau / snap de descida máximos | 0,22 / 0,22 m | Transpõe os pisos baixos existentes; não escala paredes |
| Gravidade / velocidade terminal | 9,81 m/s² / 30 m/s | Aplicadas em queda, com aterrissagem limitada pelo piso |
| Folga vertical | 0,03 m | Mesmo referencial dos pés da versão anterior |

Entrada diagonal é normalizada. O alvo é relativo à órbita da câmera. A mudança
de velocidade é limitada em comprimento, não por eixo: não há ganho diagonal.
O vetor carrega inércia finita quando a tecla é solta ou a direção invertida.
A componente que penetra uma parede é removida; a tangencial continua.
Escape, blur e aba oculta limpam teclas, velocidades e fração acumulada, sem
aplicar a frenagem normal fora de foco. Na retomada não há compensação do período
suspenso. Não foi adicionado salto.

## Colisão contínua e contato

O movimento horizontal usa o primeiro tempo de impacto do círculo varrido contra
arestas e vértices dos polígonos (incluindo pátios), círculos de obstáculos e
planos do limite temporário. O restante é projetado pelas normais encontradas,
com até seis contatos por passo. Isso substitui a preferência anterior por X
antes de Z. A fração não resolvida é descartada em vez de atravessar um canto.
Bounds dos footprints eliminam consultas distantes antes do teste de arestas.

Os sweeps são contínuos mesmo em deslocamentos longos. Os passos fixos também
limitam cada avanço de corrida a aproximadamente 3,75 cm; a superfície de altura
é consultada por passo. Isso não converte qualquer heightmap arbitrário em uma
malha física contínua: detalhes de piso mais estreitos que um passo precisariam
de um colisor explícito. Todos os obstáculos verticais do cenário continuam
usando seus colisores existentes.

O chão é o DEM bilinear **inalterado**, somado aos pavimentos procedurais já
existentes (até 18 cm). O gradiente do DEM usa diferenças centrais com amostra de
25 cm, sem somar a derivada descontínua do meio-fio. Para testes/superfícies sem
gradiente explícito, uma mediana de derivadas locais distingue degrau de rampa;
o teste de altura continua impondo o limite de transposição.

Subidas pequenas mantêm o corpo apoiado. Descidas de até 22 cm têm snap; maiores
usam velocidade vertical e gravidade. Não é permitido subir uma plataforma
durante queda. Rampas admissíveis preservam distância superficial e velocidade:
mudanças de gradiente não geram aceleração artificial. Um desnível alto ou subida
íngreme é interceptado com busca limitada na trajetória e projeção pela tangente.
O HUD distingue obstáculo, limite temporário e superfície intransponível.

## Animação e compatibilidade

Distância soma o deslocamento efetivo sobre a superfície, incluindo inclinação
contínua, sem contar teletransposição vertical de meio-fio ou queda como passada.
Velocidade vem desse avanço por passo, não da tecla solicitada. Assim a marcha
desacelera junto do corpo e a fase não avança em parede bloqueada. Idle/walk/run
são selecionados pela velocidade real (run acima de 1,7 m/s), preservando o
blending visual. O relógio de fase agora aceita frames de 100 ms e a quantização
120 Hz/144 Hz; saltos de distância incompatíveis continuam rejeitados.

Assets, strides e clipes são os mesmos. O rosto e a caminhada considerados
estranhos pelo PO **não foram refinados**. Também não há foot IK, clipes novos de
frenagem/curva ou animação de queda; no ar o estado é idle. Persistem limitações
artísticas e algum deslizamento visual. O fallback original e o MapLibre mantêm
suas licenças e comportamento próprios.

## TDD e limites

O commit `d924eba` introduziu os testes antes do código. Primeira execução:
**9 falhas / 3 aprovações**, revelando velocidade instantânea, tempo reduzido a
10 Hz, falta de contato/gravidade e bloqueio na parede inclinada. Depois vieram
testes adicionais em ciclos vermelho/verde: impedir subida durante queda e ganho
de velocidade ao entrar em rampa. Ambos falharam antes de suas correções.

Os testes cobrem aceleração, frenagem, reversão, diagonais, 10/30/60/144 Hz, blur,
delta inválido, degrau baixo/alto, rampa admissível/íngreme, queda/aterrissagem,
paredes finas, postes estreitos, cantos, recuo, tangente e distância efetiva.
Trajetos no snapshot real verificam apoio, não penetração, conversão geográfica e
equivalência 10/60 Hz. Os testes artísticos existentes e assets continuam sendo
verificados. Evidência de navegador, roteiro e métricas estão no
[relatório de homologação](../playtests/issue-30.md).

Limitações explícitas: corpo horizontal circular com obstáculos verticais,
sem teto, corpo inclinado, múltiplos pisos, plataformas móveis, corpos dinâmicos,
deslizamento gravitacional automático em encostas ou recuperação de spawn
arbitrário dentro de um edifício. O spawn homologado e os presets são externos
aos obstáculos e os sweeps preservam essa condição. A descida íngreme pode
descolar do piso e cair; não é um simulador biomecânico.

O DEM é grosseiro, não um levantamento de rampas acessíveis. O piso físico usa
a função analítica existente; as malhas visuais do solo/pavimento são trianguladas
em outra resolução. Podem existir pequenas diferenças visuais, sem alteração do
relevo para escondê-las. Validação de degraus altos/quedas usa fixtures unitárias
explicitamente sintéticas; elas não foram inseridas na cidade nem no vídeo.
