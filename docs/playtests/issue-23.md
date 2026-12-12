# Graphics Lab — homologação da issue #23

Entrega experimental de Graphics & Gameplay. A aceitação anterior do Playtest
#005 pertence à #6/PR #22; não representa aprovação deste novo Lab. Homologação
da #23 permanece pendente do Product Owner.

## Executar e comparar

```powershell
git fetch origin
git switch feat/23-graphics-lab
npm ci
npm run dev
```

Abra <http://127.0.0.1:5173/graphics-lab> (ou a porta impressa pelo Vite).
A aplicação foi deixada disponível nesse endereço para homologação local.
<http://127.0.0.1:5173/> continua a prova MapLibre homologada. Nenhuma credencial,
conta, backend ou contratação é necessária. O Lab usa dados locais; a prova
MapLibre exige internet para seus provedores.

1. Clique **Explorar cenário**. Confirme avatar humano de 1,75 m na Praça XV,
   escala urbana, vias, fachadas/telhados, árvores, materiais e sombras.
2. Caminhe com WASD/setas, corra com Shift e solte para idle. O movimento segue
   o yaw da câmera, sem bônus diagonal. Arraste o mouse para orbitar e use a roda
   para aproximar/afastar. A câmera deve acompanhar suavemente.
3. Siga para norte com W até o busto Victor Meirelles: o HUD identifica o
   obstáculo e impede atravessá-lo. Teste também paredes, troncos e mobiliário.
   Movimente-se lateralmente para deslizar/contornar; não há interiores.
4. Observe o solo e a escala das edificações. A Velha Figueira está na posição
   OSM; seu tronco/copa são estimados. Palácio Cruz e Sousa preserva footprint,
   altura tagueada de 10 m, dois pavimentos informados e cor rosa; sua arquitetura
   detalhada é procedural, não reconstrução histórica.
5. Alcance a borda do recorte: linha no mundo, minimapa e mensagem explicam que
   esse limite é temporário. O restante da cidade não foi carregado.
6. Alterne foco/aba durante o movimento: o personagem para, sem salto ao retornar.
   Use Tab/controles, Esc e **Explorar cenário** para retomar o foco no canvas.
7. Abra **Laboratório e fontes**. Compare leve/equilibrado/alto e luz solar ligada
   ou desligada. Leia diagnóstico, coordenadas e os avisos real/estimado/artístico.
8. Use **Comparar com MapLibre**. Verifique 2D, 3D, relevo, personagem e HUD anteriores;
   volte por **Abrir Graphics Lab**. Os renderizadores não coexistem no mesmo canvas.

## Verificações automatizadas

```powershell
npm run check
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $env:TEMP 'trevvos-gta-playwright'
npx playwright install chromium
npm run test:e2e
```

`check` executa ESLint sem avisos, TypeScript estrito, Vitest, verificação byte a
byte do GLB reproduzível e build. A pasta temporária do Chromium é uma escolha
local; pode ser omitida para usar a instalação padrão. O Playwright inicia seu
próprio preview em 5182. Não interrompe o servidor de homologação em 5173.

Cobertura nova: conversão geográfica ida/volta/escala métrica, interpolação e
validação dos dados reais, colisão com footprints/holes e círculos, limites,
diagonal, corrida, delta, orientação/animação, câmera/oclusão, substituição de
visual sem perder âncora, descarte deduplicado/instancing e lifecycle/abort/falha.
Os testes de navegador usam dados e renderização reais, validam colisão com um
monumento mapeado, blur, órbita, retry de dados/GLB, HUD móvel, perfis e retorno
à prova existente. Todas as regressões anteriores permanecem na suíte.

Resultado final local: **89 testes unitários em 16 arquivos aprovados**, lint,
typecheck, GLB e build aprovados; **19 cenários Playwright aprovados em 4,7 min**.
São cinco cenários novos do Lab e 14 regressões da prova MapLibre. A execução
final foi feita após restaurar/conferir os módulos de compatibilidade do avatar
e ajustar o respeito aos pavimentos informados. CI remota será vinculada ao PR.

O build avisa sobre chunks maiores que 500 kB (Three.js e MapLibre). Imports
dinâmicos separam as experiências; o Lab não carrega MapLibre como dependência
do seu mundo. O aviso é registrado, sem esconder o limite ou adicionar compressão
de assets sem necessidade demonstrada. Não houve alteração de dependências.

## Método de medição

Medição local em 11/12/2026, Windows, AMD Ryzen 7 5700U (8 núcleos/16 threads),
AMD Radeon integrada, driver 30.0.13014.8. Chromium do Playwright, viewport
1280×800, DPR 1, sem throttling de CPU. Resolução física igual ao viewport
neste ensaio; limites DPR dos perfis não mudam o DPR nativo 1.

O backend verificado é `ANGLE (AMD, AMD Radeon(TM) Graphics (0x0000164C)
Direct3D11 vs_5_0 ps_5_0, D3D11)`. O teste do Lab usa `--use-angle=d3d11` e
`--enable-gpu` no Windows, pois o headless padrão deste host escolhe SwiftShader.
Essas flags não são impostas à aplicação nem aos usuários. Para investigar o
backend padrão, defina `TREVVOS_SOFTWARE=1`; não confunda esse resultado com GPU.

Cada perfil começa em nova navegação, mesma posição/câmera, e caminha para leste
por 3,5 s. FPS/frame/p95 são a janela móvel de até 120 intervalos rAF, publicada
a cada 250 ms. `renderer.info` é zerado manualmente antes de renderizar e inclui
passes de sombras. Carga mede montagem até o primeiro frame, com cache HTTP local
possivelmente aquecido. Não é download em conexão móvel nem cold start garantido.
Heap é `performance.memory.usedJSHeapSize` do Chromium, aproximado e sujeito a GC;
não mede VRAM. Tempo de CPU em `render()` tampouco mede tempo de GPU.

Resultados brutos: [desktop](issue-23/lab-performance.json),
[viewport móvel](issue-23/lab-mobile-performance.json) e
[comparação](issue-23/comparison-performance.json).

| Perfil desktop | FPS | Frame médio / p95 | Calls | Triângulos | Carga |
| --- | --- | --- | --- | --- | --- |
| Equilibrado, sombras 1024 | 60,0 | 16,67 / 16,70 ms | 239 | 304.502 | 323 ms |
| Leve, sem sombras | 60,0 | 16,67 / 16,80 ms | 159 | 285.770 | 345 ms |
| Alto, sombras 2048 | 60,0 | 16,67 / 16,80 ms | 239 | 304.502 | 317 ms |
| Leve, apenas luz ambiente | 60,0 | 16,67 / 16,70 ms | 159 | 285.770 | 358 ms |

Heap aproximado reportado: 35,1 MB nesses quatro ensaios. Sombras acrescentaram
80 chamadas e 18.732 triângulos de passes neste enquadramento. Desligar o sol
não mudou a contagem de geometrias no perfil sem sombras; tampouco é possível
quantificar economia de GPU a partir do FPS limitado pela cadência de 60 Hz.
O resultado comprova a meta neste ensaio, não a margem de desempenho disponível.

Viewport móvel 390×844, **mesma GPU desktop**, DPR 1, perfil leve, sem throttling:
57,5 FPS, frame médio 17,40 ms, p95 16,70 ms, 82 calls, 283.562 triângulos,
carga 412 ms, heap aproximado 26,0 MB. É uma janela curta incluindo a estabilização
após trocar perfil; média maior que p95 pode decorrer de poucos frames lentos.
Não é benchmark de celular físico, tela tátil ou consumo energético.

A comparação de caminhada no mesmo backend, viewport e DPR mediu mediana
16,7 ms / p95 16,8 ms em ambas as experiências (144 amostras MapLibre,
145 Three.js). Isso compara responsividade rAF da página, com cargas e câmeras
diferentes; não conclui que os renderizadores têm custo de GPU equivalente.

O [smoke separado em SwiftShader](issue-23/software-performance.json), com o
headless padrão, Vite dev, mesmo viewport/DPR, jogador parado e 8,5 s por perfil,
mediu **1,4 FPS / 698,05 ms** equilibrado e **1,7 FPS / 589,17 ms** leve. P95:
733,30 / 616,70 ms. O backend reportou Google Vulkan SwiftShader. Esse modo
funcionou, mas não oferece jogabilidade adequada; desligar sombras foi insuficiente.
O ensaio estático/dev é separado do benchmark de caminhada/preview e não deve
ser comparado como se tivesse a mesma carga. Na homologação, confira o backend
no diagnóstico se perceber desempenho anormalmente baixo.

Assets locais de entrada: OSM JSON **197.030 bytes**, DEM **2.351 bytes** e GLB
**54.808 bytes** (254.189 bytes somados, sem compressão HTTP). Texturas originais
são geradas em memória, sem download. Build: chunk do Lab 43,64 kB (16,95 gzip),
chunk compartilhado Three/avatar 655,99 kB (165,32 gzip), entrada React/aplicação
221,57 kB (69,56 gzip), CSS Lab 4,47 kB (1,53 gzip). São tamanhos de arquivos do
build, não bytes completos da sessão nem consumo de memória gráfica.

## Capturas e vídeo reais

- [Cena inicial](issue-23/lab-desktop.png), [órbita e monumento](issue-23/lab-orbit.png),
  [Velha Figueira e arredores](issue-23/lab-figueira.png),
  [colisão identificada](issue-23/lab-collision.png),
  [perfil leve](issue-23/lab-low-profile.png) e [viewport móvel](issue-23/lab-mobile.png).
- [Referência MapLibre](issue-23/comparison-maplibre.png) e
  [Three.js no mesmo viewport](issue-23/comparison-three.png).
- [Vídeo de gameplay, 15,72 s, WebM/VP9 960×600 a 25 fps](issue-23/graphics-lab-demo.webm):
  cenário, caminhada, corrida, parada no obstáculo, deslocamento lateral e órbita
  até a vegetação. É gravação de navegador, não composição ou imagem gerada.
- [Smoke do servidor de desenvolvimento](issue-23/dev-smoke.json): React StrictMode
  ativo, um canvas, nenhum erro JavaScript ou pedido externo durante a execução
  do Lab. A suíte também testa cleanup/abort e recuperação após dados/GLB falharem.

## Limitações de fidelidade e desempenho

- OSM preserva geografia, não garante operação atual de lojas nem acurácia cadastral.
  Alturas faltantes, larguras, calçadas, fachadas/telhados e dimensões de vegetação
  são aproximações identificadas. Os seis conjuntos de bancos/postes de composição
  não são levantamento de mobiliário real. Monumentos usam volumes abstratos.
- O DEM é público, compilado e grosseiro; reamostragem não cria precisão. Há
  risco de artefatos urbanos. O jogador consulta a superfície renderizada, sem IK,
  gravidade ou reprodução de degraus históricos. Não se afirma fidelidade do
  relevo de calçadas. Fontes municipais/MDT melhores foram investigadas, mas não
  incorporadas sem estabelecer licença/redistribuição e acesso aplicáveis.
- Renderização PBR com arte procedural é uma base experimental. Vidro é opaco,
  telhados simplificados, sem interiores/reflexos fotográficos. Não há assets GTA.
- Colisão cinemática estática é conservadora; câmera tem proteção básica por
  raycast, sem solução universal para oclusões. Corrida/animação são procedurais.
- Desktop acelerado e emulação móvel não substituem aparelho móvel físico. Não
  foi medido consumo de energia nem VRAM. Software rendering é muito mais lento;
  o perfil leve não torna qualquer hardware apto a 60 FPS. A meta não é garantia.
- Um recorte de cerca de 425×399 m não comprova escalabilidade para cidade inteira.
  Batching/instancing já são usados; LOD, streaming, compressão e novos backends
  precisam de orçamento/benchmark antes da expansão. WebGPU foi investigado,
  não tornado obrigatório nem assumido como aceleração automática.

## Comparação de produto

| Aspecto | Prova MapLibre `/` | Graphics Lab `/graphics-lab` |
| --- | --- | --- |
| Mundo/câmera | Tiles e câmera cartográfica com custom layer do avatar | Scene e PerspectiveCamera Three.js independentes, escala métrica |
| Abrangência | Navegação cartográfica ampla, provedores externos | Snapshot local pequeno, terreno/pavimentos/volumes jogáveis |
| Movimento | Caminhada, idle/walk e acompanhamento dentro da câmera do mapa | Caminhada/corrida, idle/walk/run, órbita real e colisão estática |
| Aparência | Noite Atlântica cartográfica homologada | Estudo semi-realista solar, arte própria sobre dados reais |
| HUD | SVG de vias dos tiles, sem segundo renderer | SVG do snapshot, sem segundo renderer, com POIs e feedback de obstáculos |
| Compromisso | Referência preservada | Experimento comparável, sem migração definitiva aprovada |

[Fontes/direitos/fidelidade](../graphics-lab/sources.md) e
[arquitetura, Rapier/WebGPU e evolução por regiões](../graphics-lab/architecture.md).
