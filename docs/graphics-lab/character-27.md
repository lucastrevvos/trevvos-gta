# Humano articulado — fontes e arquitetura (#27)

O Playtest #007 homologou #25/PR #26 (12/12, nota gráfica 7/10). Esta entrega
altera somente a apresentação do jogador no Lab; geografia, arquitetura, simulação,
velocidades, câmera, colisões e limites permanecem. O novo resultado aguarda PO.

## Seleção e direitos

| Opção investigada | Direitos / adequação | Decisão |
| --- | --- | --- |
| [tevy Casual Walker v1](https://tevy.dev/models/casual-walker), [metadados](https://tevy.dev/models/casual-walker.json), [documentação](https://tevy.dev/docs) | Fonte declara todos os assets CC0 1.0; GLB também identifica CC0. Humano com moletom, jeans, tênis, texturas, skin e idle/walk. | Adotado com arquivo v1 e SHA fixos; sem conta, credenciais ou acesso externo no jogo. |
| [Quaternius Universal Base](https://quaternius.com/packs/universalbasecharacters.html), [Ultimate Animated Character](https://quaternius.com/packs/ultimatedanimatedcharacter), [licença geral atual](https://quaternius.com/license.html) | Páginas de packs anunciam CC0, mas a licença geral QAL de 28/08/2026 restringe redistribuição como assets. Um pacote específico exigiria conciliar sua licença efetiva. | Não incorporado; não presumir que uso comercial em jogo equivale a publicar arquivo-fonte. |
| [MakeHuman](https://www.makehumancommunity.org/about/license.html), [FAQ de exportações](https://www.makehumancommunity.org/makehuman/faq/can_i_sell_models_created_with_makehuman.html) | Core assets/exportações CC0; software separado AGPL/GPL. Assets da comunidade têm licenças próprias. | Viável, mas modelagem/roupas/rig/animação e conversão adicionais seriam necessárias; não instalado nem incorporado. |
| [Khronos/CesiumMan](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan) | Modelo CC BY 4.0, com aviso separado de marca/logo Cesium. Visual de demonstração não corresponde ao traje urbano desejado. | Não adotado. |
| [Innerscene casual rigged](https://www.innerscene.com/tools/library/3d-parts/low-poly-character-casual-male-t-pose-rigged-2de535f3) | Fonte declara CC0, incluindo modificar/redistribuir comercialmente. T-pose low-poly, sem conjunto locomotor indicado. | Não adotado; tevy ofereceu apresentação/animações mais adequadas. |

Não usamos Mixamo, assets de GTA/outros jogos, pacotes pagos ou licença de
redistribuição incerta. Não foi contratado serviço nem inserida credencial.

### Licenças separadas do asset adotado

- **Geometria e rig:** Casual Walker, publicado por **tevy**, CC0 1.0. Não foi
  fornecido outro nome pessoal de autoria; não atribuímos a modelagem ao projeto.
- **Texturas embarcadas:** cor, normal e roughness KTX2, tevy, CC0 1.0, sob a
  mesma declaração explícita de assets da fonte. Não são fotografias adicionadas.
- **Idle e walk:** clipes originais do arquivo tevy, CC0 1.0. Look_around/wave
  existem no GLB de origem, mas são filtrados e não são funcionalidades do jogo.
- **Run e calibração:** keyframes originais, autoria Codex para Trevvos, MIT.
  Não é mocap nem um clipe de corrida fornecido por tevy. Geração reproduzível em
  `scripts/avatar/prepare-run.mjs`, exportada em `locomotion.json`.
- **Fallback:** Trevvos Citizen original, MIT, seu GLB/gerador/aviso não mudam.
- **Software de decode:** Three.js MIT, meshoptimizer MIT/Arseny Kapoulkine,
  Basis Universal Apache-2.0/Binomial. Avisos completos em `public/vendor/`.

[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) permite uso,
modificação e redistribuição comercial. O [aviso distribuído](../../public/models/human/LICENSE.txt)
preserva atribuição voluntária e separa código, modelo, texturas e animações.
GLB v1 inalterado, **1.789.516 bytes**, SHA-256
`60f7fec2c35fc46b848d99da4c67f43213eea6d8464aa05ac683ffacf2a576d7`.
Metadados da fonte arquivados em `public/models/human/source.json`.

## Separação da simulação

- `player.ts` continua dono de coordenadas, velocidade, distância, heading e
  estado locomotor; `input.ts`, física, terreno e câmera não mudam.
- `assets.ts` carrega GLB, texturas e dados locomotores locais, valida rig/clipes,
  detecta falhas e oferece o GLB original como fallback. URL `avatar=original`
  permite comparação explícita, não personalização. Decoders vêm da dependência
  Three já instalada, com um worker e descarte após decode; não há CDN em runtime.
- `characterVisual.ts` recebe um DTO de movimento e delta, sem escrever no
  jogador. Possui modelo normalizado, mixer, pesos, fase e direção visual. A sessão
  controla sua montagem/dispose. Outro personagem pode ter outro descritor/stride;
  não criamos customizador, sistema de veículos, retarget universal ou multiplayer.
- `shared/avatarAsset.ts` libera também Skeleton/bone texture de forma deduplicada.
  MapLibre continua usando exclusivamente o avatar original e animação procedural.

Escala de referência **1,75 m** na pose de referência, Y cima, frente +Z do modelo.
A direção visual usa `π − heading`. A simulação mantém 1,5 m/s e 4,5 m/s. Altura
aparente varia com flexão de joelhos e respiração, sem esticar o corpo a cada frame.

## Mixer, passos e transições

Um AnimationMixer avalia idle/walk/run e mistura as três ações. Pesos convergem
exponencialmente (τ 80 ms), preservando soma 1 e evitando troca abrupta. Idle usa
tempo limitado por delta. Walk/run usam fase comum comandada pela **distância real**;
ações pausadas têm seu tempo amostrado nessa fase antes da avaliação do mixer.
Assim, colisões não continuam tocando caminhada a velocidade cheia.

O script mede velocidade do tornozelo durante apoio no walk original, após escala
1,75 m. O ciclo corresponde a **1,31467 m**, não uma constante de velocidade do
jogador. Em 1,5 m/s o clip é amostrado a cerca de 1,18× sua cadência nominal.
Run tem ciclo de 2/3 s e 3 m por ciclo: 4,5 m/s equivale a 1×. A mudança entre
walk/run mantém fase e interpola cadência, reduzindo saltos de perna.

O run original usa curvas de apoio/recolhimento, joelhos articulados, movimento
oposto dos braços, cotovelos flexionados e oscilação do quadril/torso. A solução
geométrica de duas articulações é **ferramenta de autoria offline**, não IK avançada
em gameplay. Keyframes são quantizados para geração determinística entre plataformas.

Os clips são in-place: a raiz global é movida exclusivamente pela simulação.
Oscilações locais do quadril não duplicam deslocamento. Heading visual segue arco
mais curto, τ 90 ms, com limite de 8 rad/s. Delta máximo 50 ms impede saltos após
suspensão; deslocamento incompatível com delta não dispara ciclos inteiros.

## Recursos e falhas

GLB usa EXT_meshopt_compression/KHR_mesh_quantization e texturas KTX2; isso justifica
os decoders locais, sem nova dependência npm. O worker termina em `finally`.
Decode em andamento pode concluir após abort; a cena tardia é descartada, nunca
reativada. Falha do humano, clipe ou textura usa o original com indicação visível;
falha de ambos mantém o erro/retry do Lab. Há opção de tentar o humano novamente.

Desmontagem para loop/input, para ações, libera caches do mixer e depois descarta
geometrias, materiais, imagens, texturas e skeleton/bone texture. Contexto do Lab
continua próprio; o contexto MapLibre nunca é perdido por esse descarte.

## Limites

Não há foot IK no terreno, travamento físico completo dos pés, clips específicos
de curva/retorno ou aceleração da simulação. O apoio foi validado em plano; rampas,
paradas e inversões bruscas ainda podem mostrar deslizamento/transição residual.
A direção visual amortecida pode atrasar em relação à velocidade em uma inversão.
Run é animação original aproximada, não captura de movimento ou qualidade AAA.
Texturas/skinning aumentam payload/carga/custo de GPU; medir, não presumir equivalência.

[Comparações, vídeo, verificações e benchmarks](../playtests/issue-27.md).
