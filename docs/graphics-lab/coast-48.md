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
