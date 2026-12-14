# L4.1 — costa e corredor piloto (#48)

**Piloto ativado em `/graphics-lab` após ida e volta nativa aprovada.**
Base homologada: `d72903a545e184260fcf660af56dd38ebdc05aa1` (squash PR #47,
Playtest #016, 6/6). [Plano/fontes L4.0](district-46.md) preservados; sem nova
aquisição, alteração do DEM ou ampliação do plano.
O manifesto da #46 continua histórico de preparação; a ativação atual está em
`public/data/graphics-lab/coastal/catalog.json` (`runtimeEnabled: true`).
[Mapa real do piloto planejado](district-46/map.svg).

## Geografia e segurança

Catálogo costeiro separado: **22 células de 256 m**, 12 anteriores + 10 planejadas,
com as seis lacunas preservadas. Origem, escala e guarda de 1.500 m por eixo
inalteradas. `test:geography` repete a auditoria independente: erro máximo
amostrado de distância 0,129 m; não mede precisão cadastral/qualidade do DEM.

`prepare-coast.mjs` reproduz tudo offline a partir de OSM sanitizado, DEM pinado,
fonte original do Centro e plano. Meias-arestas seguem a costa dirigida real:
terra à esquerda em lon/lat, direita no plano X/−Z. Bordas do domínio são cortes
computacionais, **não costa inventada**. Pontas internas abertas, orientação
contraditória e relações incompletas impedem geração. Faces sem classificação
ficam desconhecidas/bloqueadas; um ponto conhecido não fabrica terra.
Ilhas, anéis e buracos são preservados. Este snapshot gera duas faces de terra,
quatro de água e nenhuma desconhecida. Relações completas de água complementam
a costa. Operações locais arredondam a micrômetros; coordenadas OSM são preservadas.

Terreno, pavimentos, asfalto e meios-fios usam a mesma máscara. Alturas/UVs
interpolam os triângulos originais. Seções verticais procedurais fecham o corte
visual; não são levantamento de muro marítimo. Mar: **0 m nominal**, −13,496 m
local, sem marés ou datum vertical certificado. Lagos isolados têm nível local
estimado. A grade de 4 m não melhora a precisão nativa do DEM grosseiro.

Footprints/alturas/owners antigos prevalecem por ID. Entidades novas cujo centro
fica fora do plano são delegadas uma vez à primeira célula realmente intersectada;
feições apenas no halo não ganham desenho. Nada é relocalizado. Hashes, geometria,
ownership, amostras DEM e halos de 128 m são verificados automaticamente.

Água, desconhecido, lacunas e regiões não prontas geram guardas em sweeps/slides.
Superfície só existe na célula residente exata, dentro da máscara e limites;
sem suporte da região vizinha. Perder suporte interrompe movimento sem NaN,
queda no vazio ou teleporte. Bicicleta estacionada sem suporte fica invisível
e não montável até a região ficar pronta. NPCs reutilizam suporte/colisões.

Rota: **1.610,002 m no grafo OSM** até o passeio próximo à Praça Esteves Júnior,
−48.5535985/−27.5865938. Circulação de calçada em ruas comuns e larguras são
estimadas para gameplay; não há promessa de acessibilidade/segurança viária real.
Passeio final `bicycle=no`, ciclovia adjacente `foot=no`: colisores específicos
preservam restrições. A passagem transversal só é liberada em **nó compartilhado
OSM**, caminho pedonal permitido e mesmo nível/ponte/túnel. Faixa de 2 m/junção
arredondada de 1 m são estimativas; não criam conexões por proximidade.
Nó `7185055657`, footway `1364862820`/cycleway `769728468`, necessário na validação;
circulação longitudinal na ciclovia continua bloqueada ao pedestre.
**Nenhuma nova rota ciclável homologada**: estacione/desmonte em trecho permitido
e continue a pé. A bicicleta e o percurso anterior são preservados.

## Mar, áudio e recursos

Uma malha e um ShaderMaterial compartilhado: ondulações, normal procedural,
cores, Fresnel e brilho solar estilizado. Uniformes acompanham o ambiente;
sem reflexões completas, FBO, pós-processamento ou física aquática. Não recria
malha por frame. Perfil leve reduz amplitude; **Ondulações do mar** e efeitos
ambientais permitem reduzir movimento. Horizonte visual não é área explorável.
Malha/material pertencem à sessão, com descarte idempotente.

Água sonora original MIT: mono/22.050 Hz, seis segundos, **529.200 bytes PCM**.
Reutiliza slot espacial existente, atenua por distância e só mantém âncora com
terra residente. Unload usa o fade/lifecycle sonoro existente. Máximo inalterado
**7 loops + 2 impactos**, mute/volume/foco/autoplay. Total PCM **4.088.952 bytes**;
nove sons anteriores têm hashes preservados no [manifesto](sound-assets-41.json).
RMS não comprova qualidade auditiva; a escuta permanece na homologação humana.

Payloads regionais: **4.977.373 bytes** no disco, servidos sob demanda.
Máscara global **20.296 bytes** e geometria marítima **7.678 bytes** são recursos
visuais compartilhados fora dos leases. Estimativas regionais não são VRAM ou
memória total. Limites preservados: **6 leases/64 MiB, 2 fetches/1 construção**,
120 Hz, LOD e índices existentes.

Dependência: `polygon-clipping@0.15.7` (MIT), para interseção/diferença robustas
com buracos. Booleanas próprias ampliariam o risco sem benefício demonstrado.
Transitivas robust-predicates/Unlicense e splaytree/MIT. [Avisos completos](../../public/data/graphics-lab/coastal/LICENSE.txt).
OSM/ODbL, Mapzen/DEM/USGS/NOAA conservam direitos separados da #46. Nenhum dado
municipal sem licença clara foi incorporado. Shader e som são originais.

## Homologação

```powershell
npm ci
npm run check
npm run dev -- --port 5173 --strictPort
# http://127.0.0.1:5173/graphics-lab
# Anterior: /graphics-lab?coast=off
# Estático: /graphics-lab?streaming=off
npm run test:e2e -- e2e/coast.spec.ts
```

WASD/setas, Shift para correr, arraste para orbitar, roda para distância.
Em Laboratório e fontes, pause o relógio e compare 14h, 17:30, 22h e chuva.
Ative áudio explicitamente. `?coast=pilot&view=coast` é inspeção; **não comprova
percurso**. O teste de rota começa na Praça XV e retorna com teclado/mouse,
sem reload/teleporte.

Percurso Playwright: **22 min**, Praça XV → orla → Praça XV, **3.295,868 m**
efetivos (inclui acesso inicial/altura/aproximações), uma navegação, zero erros
JS, sem teleporte/reload. Posição final **0,17 / 0,22 / 0,12 m**. Pico de seis
regiões, **24 descarregamentos**. Na orla: quatro residentes/8,6 MiB; ao voltar:
seis/44,7 MiB estimados. Não é pico de memória de todo o processo.
[Registro nativo](../playtests/issue-48/native-route.json).

TDD cobre orientação/topologia, desconhecido conservador, recorte/UV/alturas,
travessia OSM, guardas em 10/30/60/144 Hz, suporte ausente e bicicleta no unload.
Integridade cobre as 22 regiões, seis lacunas reais, ownership sem duplicação,
DEM/halos canônicos, partição completa e ausência de interseção terra/água.
`npm run check`: lint, typecheck, **206 testes/39 arquivos**, **9 testes Python +
3 Node geográficos**, GLBs original/humano, regiões antigas/novas, preflight,
dez sons e build aprovados. `npm ci` e audit: zero vulnerabilidades.
Permanece o aviso conhecido de chunks acima de 500 kB; sem supressão.

`coast=off` compara os 12 arquivos antigos com o runtime atual; não é checkout
da versão histórica. `/` preserva MapLibre e `streaming=off` o recorte estático.
#29/#36/#45 continuam fora do escopo. Sem natação, ponte, tráfego, novos bairros
ou serviços pagos.

## Desempenho medido

Código `71bf936`, árvore de código limpa e hashes em cada JSON. Windows, AMD Ryzen 7 5700U / Radeon integrada, Chromium 160.0.8195.19, ANGLE D3D11, 1280×800/DPR1. Mesmo harness da #46: replay de simulação a 60 Hz, física 120 Hz, 120 ticks de aquecimento + 480 medidos, streaming/NPCs/áudio ligados. Nenhum outro teste, captura ou codificação junto. CPU render não é GPU; heap não é VRAM. Uma repetição por cenário, sem significância estatística.

| Cenário | FPS pela média RAF | RAF média/p95/p99/máx ms | CPU render média/p95 ms | GPU válida média/p95 ms | Calls / triângulos |
|---|---:|---|---|---|---:|
| Centro: catálogo anterior | 55,43 | 18,04 / 32,40 / 52,30 / 106,90 | 6,87 / 9,80 | 8,37 / 17,36 | 478 / 501738 |
| Centro: piloto | 53,78 | 18,59 / 33,50 / 68,30 / 157,30 | 7,19 / 10,90 | 8,74 / 20,87 | 572 / 514512 |
| Orla: dia | 59,49 | 16,81 / 18,50 / 24,50 / 113,70 | 1,68 / 2,20 | 6,34 / 9,23 | 46 / 75964 |
| Orla: pôr do sol | 59,41 | 16,83 / 18,40 / 22,90 / 118,50 | 1,70 / 2,10 | 3,94 / 9,18 | 52 / 75276 |
| Orla: noite | 59,60 | 16,78 / 18,00 / 20,20 / 101,90 | 1,26 / 1,60 | 3,24 / 7,87 | 23 / 41311 |
| Orla: chuva | 59,52 | 16,80 / 17,90 / 18,70 / 106,80 | 1,65 / 2,10 | 3,03 / 9,14 | 37 / 70908 |
| Orla: ondas desligadas | 59,54 | 16,80 / 18,50 / 19,40 / 112,80 | 1,64 / 2,10 | 2,87 / 9,11 | 46 / 75964 |
| Orla: perfil leve | 59,77 | 16,73 / 18,00 / 18,80 / 76,30 | 1,26 / 1,60 | 2,42 / 6,49 | 23 / 41951 |

| Cenário | CPU física média/p95 ms¹ | Carga ready ms | Heap MB² | Regiões / MiB estimados | Long task máx: medição / início ms |
|---|---|---:|---:|---|---:|
| Centro: catálogo anterior | 0,10 / 0,20 | 3231 | 139,00 | 5 / 38,71 | 93 / 1580 |
| Centro: piloto | 0,11 / 0,20 | 3641 | 157,00 | 5 / 40,71 | 148 / 1619 |
| Orla: dia | 0,07 / 0,20 | 2109 | 123,00 | 4 / 8,60 | 99 / 541 |
| Orla: pôr do sol | 0,06 / 0,20 | 2330 | 123,00 | 4 / 8,60 | 104 / 602 |
| Orla: noite | 0,08 / 0,20 | 2079 | 123,00 | 4 / 8,60 | 87 / 588 |
| Orla: chuva | 0,08 / 0,20 | 2221 | 123,00 | 4 / 8,60 | 92 / 569 |
| Orla: ondas desligadas | 0,10 / 0,20 | 2132 | 123,00 | 4 / 8,60 | 98 / 532 |
| Orla: perfil leve | 0,07 / 0,20 | 2390 | 123,00 | 4 / 8,60 | 62 / 815 |

¹ Janela móvel final de 120 amostras, como na #46. ² Heap reportado pelo navegador é aproximado/quantizado. A carga ready não significa que todo primeiro uso de shader/upload terminou. GPUs: 480 amostras válidas por cenário, zero disjoint. JSONs incluem candidatos físicos/superfícies, recursos, poses, NPCs e long tasks.

**GPU dentro de 12/24 ms média/p95 em todos os casos. CPU render média excede a meta de 6 ms no Centro em ambos os catálogos**; p95 permanece abaixo de 12 ms. Não garantimos 60 FPS. No controle contemporâneo, piloto: CPU +4,7%, GPU média +4,4%, calls +19,7%, triângulos +2,5%. Mesmas cinco regiões e 12 NPCs/11 desenhados; há 26 nós LOD adicionais nos dados costeiros. Isso registra o aumento de trabalho; não prova causalidade isolada de cada componente.

O histórico homologado da #46 mediu CPU 5,42/GPU 8,19 ms; o controle contemporâneo mediu 6,87/8,37 ms com os mesmos 478 calls/501738 triângulos. Há variabilidade entre sessões; não atribuímos toda a diferença à expansão. Nenhum orçamento foi aumentado.

Na vista costeira, desligar ondas manteve 46 calls/75964 triângulos: GPU média 6,34 → 2,87 ms nesta repetição, p95 quase igual. É uma observação, não ganho universal. Perfil leve: 23 calls/41951 triângulos. Noite/chuva mudam luz, visibilidade e população, portanto não isolam apenas o shader marítimo.

**Picos de carregamento continuam:** long tasks iniciais até 1.619 ms e durante medição até 148 ms. Primeiro uso/compilação/upload ainda pode interromper brevemente a fluidez, embora o percurso nativo tenha completado com suporte seguro. Não implementamos preparação assíncrona de shaders nem alegamos resolver esse gargalo. Os testes de movimento agora aguardam deslocamento observado, sem esconder os números de carga.

[JSON diurno](../playtests/issue-48/coast-day-world.json); demais `*-world.json` no mesmo diretório. Para repetir, configure os valores abaixo e varie ONLY=collision/COAST=off para controle, HOUR=17.5/22, WEATHER=rain, SEA=reduced e PROFILE=low.

```powershell
$env:TREVVOS_BENCH_OUTPUT="docs/playtests/issue-48"
$env:TREVVOS_BENCH_ONLY="coast"
$env:TREVVOS_BENCH_COAST="pilot"
$env:TREVVOS_BENCH_STREAMING="on"
$env:TREVVOS_BENCH_ENV="simulated"
$env:TREVVOS_BENCH_HOUR="14"
$env:TREVVOS_BENCH_WEATHER="clear"
$env:TREVVOS_BENCH_NPCS="on"
$env:TREVVOS_BENCH_AUDIO="on"
$env:TREVVOS_BENCH_FRAMES="480"
node scripts/benchmark-world.mjs http://127.0.0.1:5173 repeticao on
node scripts/capture-coast.mjs
```

## Evidências e cobertura

[Dia](../playtests/issue-48/sea-day.png) · [Pôr do sol](../playtests/issue-48/sea-sunset.png) · [Noite](../playtests/issue-48/sea-night.png) · [Chuva](../playtests/issue-48/sea-rain.png). Mesma posição/câmera; NPCs e ondas são dinâmicos. Capturas reais inspecionadas, sem edição artística.

[Vídeo ambiental com áudio nativo](../playtests/issue-48/coastal-environment.webm): canvas + mix final Web Audio, sem microfone/trilha importada; não é benchmark. [Percurso contínuo a 16×](../playtests/issue-48/coastal-journey-16x.webm): gravação nativa completa condensada, sem cortes/teleporte, sem áudio. Original integral de 22 min/240,5 MB preservado localmente em `$env:TEMP/trevvos48-native-complete.webm`; hash no manifesto de vídeo.

**11 cenários Playwright únicos aprovados:** percurso completo; água/efeitos/máscara-falha/retry; bicicleta-borda-falha/retry; estático/fallback/desmonte; ambiente; câmera/geografia/colisão; recuperação catálogo/GLB; MapLibre; pedestres; áudio; região indisponível/retry. A primeira seleção teve duas falhas: checkbox controlado com feedback atrasado (corrigido) e espera fixa de 700 ms durante compilação inicial (trocada por deslocamento observado). Reexecução 2/2 aprovada; outros oito já aprovados. [Comandos/cobertura](../playtests/issue-48/verification.json).

Omitidos: percurso ciclável até a orla (não homologado), repetição integral de polimento/perfis antigos, celulares físicos e distribuição de frame times de toda a ida/volta. O percurso longo comprova funcionalidade/streaming; desempenho foi medido em vistas/replays comparáveis, sem o custo da gravação. Limitações do DEM, calçadas estimadas, áreas fora do catálogo fechadas e dívidas #29/#36/#45 permanecem.
