# Issue #5 — movimento virtual e animações

Validação automatizada em 11/12/2026, Windows, Node 24.15.0/npm 11.12.1,
Chromium via Playwright 1.66.0. Aceite manual do Product Owner ainda pendente.
Implementação exclusiva da #5; PR #20 aceito foi integrado por squash antes do início.

## Como homologar

Na branch `feat/5-virtual-movement-animation`:

```sh
npm ci
npm run check
npx playwright install chromium
npm run test:e2e
npm run dev -- --port 5173 --strictPort
```

Abra http://127.0.0.1:5173. O servidor usa somente loopback.

1. Confirme mapa 2D e navegação por setas antes de ativar o personagem.
2. Abra **Visão 2D / 3D**, aguarde o modelo e clique em **Controlar personagem**.
   O painel fecha e o canvas recebe foco. Confira o estado de controle ativo.
3. Caminhe com **WASD** e **setas**. W/↑ avança na direção apontada pela câmera;
   gire com mouse, solte e pressione a tecla novamente para comparar direções.
   O personagem vira para o deslocamento. Mouse continua disponível para inspeção.
4. Compare caminhada reta e diagonal: ambas usam 1,5 m/s. Observe braços/pernas
   alternados e retorno à pose de descanso ao soltar as teclas.
5. Caminhe até um limite (aproximadamente 20–25 s do centro). O passo para fora
   é recusado, aparece **Limite da exploração** e o personagem permanece dentro.
   Solte a tecla e use uma direção para o interior para continuar.
6. Caminhe por alguns segundos e confirme que a câmera recentra antes de o
   personagem sair da área visível. Zoom, inclinação e direção são preservados.
7. Durante a caminhada, alterne para outro aplicativo/aba ou clique em um controle.
   Movimento para imediatamente; ao retornar, pressione uma nova tecla.
8. Use **Esc** com o canvas em foco ou **Sair do controle**. As setas voltam a mover
   o mapa; o personagem fica parado. Controles HTML conservam seu teclado.
9. Ative **Relevo experimental**, aguarde dados sob os pés e caminhe novamente.
   Confira posição no terreno e aviso enquanto falta DEM; desligar relevo restaura
   base plana. Trocar para **Mapa 2D** encerra controle e preserva navegação.
10. Recarregue, inspecione o modelo e teste zoom/edifícios. Não há persistência de
    posição nem GPS: cada nova sessão começa na posição configurada da praça.

Em telas móveis, este protótipo ainda exige teclado físico/externo. O teste
automatizado emula teclas; não há joystick touch nem avaliação de celular físico.

## Fluxo e decisões

Botão de controle → entrada no canvas → vetor relativo ao bearing → normalização
→ velocidade × delta → conversão Mercator/metros → verificação de limites
→ estado geográfico/orientação → pose procedural/DEM → camada Three.js no mapa.
Não há API/backend nessa trajetória. Cartografia/DEM mantêm seus provedores e créditos.

- `characterMotion.ts`: estado e atualização pura. Configuração inicial 1,5 m/s,
  máximo de 50 ms por passo. Excesso de tempo é descartado; não há tentativa de
  compensar aba suspensa com um salto. Abaixo de 20 quadros/s o movimento pode
  desacelerar, uma escolha explícita para limitar passos neste protótipo.
- Área virtual: oeste -48.55005, leste -48.54945, sul -27.5978, norte -27.5972,
  aproximadamente 59 × 67 m em torno da posição inicial na Praça XV. Retângulo
  configurável, sem inferir obstáculos nem garantir que todo ponto seja caminhável.
  Passos diagonais que ultrapassam a borda também são recusados por inteiro.
- `playerInput.ts`: WASD/setas, aliases sem duplicar velocidade, teclas opostas se
  anulam; modificadores, composição e autorepeat não iniciam novos movimentos.
  Listeners só existem no modo de controle. Blur/visibility limpam teclas e tempo.
- `movementSession.ts`: RAF sob demanda durante entrada ativa, cancelado ao soltar,
  perder foco, chegar à borda ou desmontar. Publicação para React limitada a 10 Hz
  durante caminhada, com publicação imediata na parada. Nenhum RAF de idle.
- Teclado do MapLibre é desativado e restaurado ao estado anterior ao sair,
  falhar/recarregar modelo ou desmontar; navegação por mouse permanece disponível.
- Câmera mínima: recentraliza ao sair de 30–70% da largura ou 40–65% da altura,
  sem alterar zoom, bearing ou pitch. Isso pode produzir recentralização perceptível;
  amortecimento, câmera definitiva e HUD de missões continuam na #6.
- O GLB original foi adaptado pelo gerador versionado, sem trocar a aparência:
  quatro pivôs de membros, 17 malhas, oito materiais compartilhados, 416 triângulos,
  54.808 bytes, sem texturas/clips externos. MIT e autoria original preservadas.
  Walk oscila membros conforme distância percorrida; idle é pose estática deliberada,
  sem respiração contínua. Não há IK, articulação de joelhos ou foot locking.
- Posição/heading atuais alimentam a matriz geográfica. DEM é consultado sob o
  personagem a cada passo. Dados pendentes ocultam o modelo e suspendem avanço
  até obter solo; DEM indisponível usa o fallback plano existente. Altitude é aproximada.
- Um único canvas/contexto e profundidade compartilhada; descarte existente de
  geometrias/materiais/texturas/renderer, abort e gerações de retry preservados.

Referências de API: [escala métrica Mercator](https://maplibre.org/maplibre-gl-js/docs/API/classes/MercatorCoordinate/)
e [controle do teclado](https://maplibre.org/maplibre-gl-js/docs/API/classes/KeyboardHandler/).

## Verificações

`npm run check`: lint sem avisos, TypeScript estrito, **61 testes em oito arquivos**,
GLB reproduzível byte a byte e build de produção aprovados. Não houve mudança de
dependências nem de lockfile; `npm ci` não foi necessário nesta alteração.

Os testes unitários incluem metros em diferentes latitudes, direções de câmera,
diagonais, velocidade, delta inválido/suspensão, quatro bordas, orientação/pose,
teclas opostas/aliases, blur/aba oculta, cancelamento de RAF/listeners, retry e
devolução do teclado, DEM nas coordenadas atualizadas e ausência de repinturas de idle.
Os testes existentes de StrictMode, resposta tardia e descarte continuam passando.

Playwright: **11 cenários** com dados reais/WebGL — regressão 2D/3D/relevo, falhas
de rede/modelo/DEM/WebGL, inspeção, WASD/setas, diagonal, orientação relativa à câmera,
blur, retorno ao teclado do mapa, caminhada sobre DEM e perfil móvel com CPU 4×.
Os novos testes também gravam WebM. Sem erros de página/shader nos cenários de movimento.

O dev server também foi validado no Chromium com React em StrictMode: um canvas,
modelo pronto, movimento, parada e saída do controle sem erro de página.

## Evidências e desempenho

Capturas reais, sem composição ou geração de imagens:

- [Caminhada no desktop](issue-5/walking-desktop.png)
- [Posição após caminhar sobre DEM](issue-5/walking-terrain.png)
- [Caminhada no perfil móvel](issue-5/walking-mobile.png)
- [Gravação curta do navegador](issue-5/walking.webm)
- [Medições brutas do perfil móvel](issue-5/movement-performance.json)

As medições usam viewport 390×844, DPR solicitado 3, limite de canvas 1,25 e CPU 4×.
Os intervalos rAF medem responsividade da página, não FPS do renderer/GPU. O JSON
registra mediana/p95 durante caminhada, heap total da página e duração de tarefas
durante 1,2 s parado. A posição permanece estável nesse intervalo; cancelamento
do loop é verificado também com RAF controlado no teste unitário.
Na execução final: 42 amostras, mediana **50,1 ms**, p95 **83,4 ms**, heap total
**19.855.156 bytes** e **0,025867 s** de tarefas durante o intervalo idle.
Há variação entre execuções (medianas 33,3–50,1 ms); não é garantia de 60 FPS.
A gravação é um trecho de aproximadamente 12 s do WebM real, recortado com
o ffmpeg local incluído pelo Playwright, sem composição nem alteração da cena.

MapLibre e Three.js permanecem os principais custos. Build: entrada 1.327,26 kB
(374,66 kB gzip), camada 3D lazy 618,49 kB (154,87 kB gzip), worker 524,26 kB.
O aviso de chunks acima de 500 kB continua visível. A adaptação adiciona nove
malhas/draw calls ao modelo anterior para permitir membros independentes.

Sem garantia de desempenho em celular físico, GPU, bateria ou memória de vídeo.
Não há colisões completas, relevo de levantamento, veículos, multiplayer, missões,
personalização, persistência, backend ou serviço contratado. Rede pública/WebGL são
necessários aos testes reais; CI padrão permanece sem rede cartográfica.
