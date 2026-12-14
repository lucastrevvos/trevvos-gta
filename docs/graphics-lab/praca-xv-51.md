# L4.2.1 — inventário e equipamentos da Praça XV (#51)

Base `3e26843` (squash PR #49, CI aprovada). Aceite técnico do PO com ressalvas:
Playtest #017, **8/15, imersão 4/10**. Não constitui aprovação visual do litoral.
Expansão congelada; só três exteriores foram alterados. #29/#36/#45/#50 em Backlog.

## Inventário e evidências

[Inventário estruturado](praca-xv/inventory.json) · [Mapa georreferenciado](praca-xv/map.svg).
São 40 registros OSM da praça/entorno imediato e dez lacunas de levantamento.
Cada registro conserva ID, geometria, data/versão, fonte, dimensões calculáveis,
estimativas, permanência, estado no jogo, próxima tarefa, confiança e status.
Não é inventário exaustivo certificado nem comprovação de presença atual.
As lacunas têm geometria/coordenadas nulas; não aparecem como objetos no mapa.
Barracas são temporárias: uma zona OSM ou programação pública não fixa seu layout.
Coreto/chafariz/pergolados não foram declarados existentes sem confirmação atual.
Mobiliário artístico anterior não equivale a posições reais de bancos/postes/grades.

![Mapa sobre a geometria OSM real](praca-xv/map.svg)

| Equipamento / ID | Evidência externa observada | Implementação / confiança |
|---|---|---|
| Posto PM — way/985862702 | [Reportagem NSC/Globo de 2018](https://globoplay.globo.com/v/6818199/) e seu quadro público | Volume térreo claro, platibanda, faixa inferior castanha, porta envidraçada e janela alta. Referência histórica; estado atual não vistoriado. Altura ~3,35 ±0,5 m. |
| Banca Praça XV — way/673893585 | [Cotidiano UFSC, junho/2026](https://cotidiano.sites.ufsc.br/dona-solange-e-a-resistencia-de-uma-das-bancas-de-jornais-mais-antigas-de-florianopolis%EF%BF%BC/), foto com nome visível | Cobertura curva verde, nervuras, perfis cinza, atendimento recuado e expositores abstratos. Alta confiança na tipologia observada; altura ~3,2 ±0,4 m e detalhes aproximados. |
| Floricultura Velha Figueira — way/673893584 | [Galeria NSC com foto PMF legendada Florabel](https://www.nsctotal.com.br/colunista/renato-igor/veja-os-528-pontos-que-vao-a-concessao-em-florianopolis) e [posição publicada](https://www.benditoguia.com.br/empresa/florabel-arte-floral-servicos-centro-florianopolis-sc) próxima ao footprint | Friso arredondado claro, pilares castanhos, vegetação sobre cobertura, vasos e atendimento aberto. Associação comercial provável, confiança média; altura ~3,3 ±0,5 m. |

Dimensões horizontais calculadas dos footprints, sem precisão cadastral garantida;
valores e incertezas no JSON. Fonte PMF não implica licença aberta das fotos.
Fotografias foram observadas em memória e referenciadas por links, **não copiadas
ao repositório, projetadas sobre meshes ou usadas como texturas**. Não reproduzimos
pessoas reais, publicidade, selos/logos, interiores ou detalhes operacionais policiais.
Materiais e geometria são originais **MIT**, em `equipment.ts`/`materials.ts`.
Base derivada OSM conserva ODbL e avisos anteriores; nenhum asset comprado.

A fotografia de floricultura do Blog of Dimi era da Praça Getúlio Vargas e foi
descartada. Os três links fornecidos pelo PO apontavam à mesma vista Google;
o acesso retornou 403. Não extraímos geometria/coordenadas/texturas do Street View.
O modelo usa os footprints versionados e as referências independentes acima.

## Integração e limites

Os equipamentos antes eram edifícios genéricos de 9 m, fachadas e telhados
aleatórios. Agora a construção específica entra por ID, com `continue` antes
da construção genérica: uma âncora por owner, sem sobreposição/duplicação.
Colisores continuam sendo os footprints OSM; teto/vasos não criam barreiras novas
fora do envelope. Não há entrada em interiores; o envelope físico é conservador.
Catálogos anterior/piloto e recorte estático usam a mesma função de geração.
MapLibre, cenário, mar, NPCs, física, streaming e limites 6 leases/64 MiB preservados.

O datum de cada modelo acompanha o acesso +0,18 m de pavimento existente. Saias
de parede acompanham as alturas locais para evitar vãos sob fachadas; cobertura
permanece nivelada. O DEM não foi alterado. Sua variação no footprint chega a
~0,81 m na banca: assentamento/altura aparente em lados diferentes continuam
aproximados. Cores, profundidades dos vãos, curva do toldo e disposição dos vasos
são estudos visuais, não medidas em campo. Não prometemos réplica arquitetônica
certificada; fotos atuais frontal/lateral seriam úteis especialmente para o posto.

Detalhes estáticos são agrupados por material, sem renderer/RAF ou textura por
ornamento. Materiais pertencem à paleta compartilhada, geometrias ao lease.
Não houve expansão nem implementação dos outros elementos do inventário.

## Homologação

```powershell
npm run check
npm run dev -- --port 5173 --strictPort
# http://127.0.0.1:5173/graphics-lab
python scripts/geography/inventory-praca-xv.py --check
```

Em **Ponto de observação**, selecione Banca, Posto PM e Floricultura. Caminhe até
o exterior, inspecione arrastando o mouse e compare com os links reais. A pessoa
em cena mantém escala de 1,75 m. `coast=off` compara o catálogo anterior;
`streaming=off` preserva o recorte estático e `/` a prova MapLibre.

Capturas antes/depois usam posição/câmera idênticas, 1280×800/DPR1, perfil
equilibrado, 14h/limpo/relógio pausado e NPCs desligados apenas na captura para
isolar arquitetura. Os manifestos preservam os parâmetros reais; a formatação
do módulo de presets mudou seu hash, sem alterar esses valores.

| Local | Antes | Depois |
|---|---|---|
| Banca | [captura](../playtests/issue-51/before-newsstand.png) | [captura](../playtests/issue-51/after-newsstand.png) |
| Posto | [captura](../playtests/issue-51/before-police.png) | [captura](../playtests/issue-51/after-police.png) |
| Floricultura | [captura](../playtests/issue-51/before-florist.png) | [captura](../playtests/issue-51/after-florist.png) |


## Desempenho comparável

[Dados resumidos](../playtests/issue-51/performance.json) e quatro JSONs brutos no
mesmo diretório. Ryzen 7 5700U/Radeon integrada, Windows, Chromium 160.0.8195.19,
ANGLE D3D11, 1280×800/DPR1, equilibrado, 14h/limpo/pausado, áudio/NPCs/streaming/LOD
ligados. 120 ticks de aquecimento + 480 medidos, mesmo replay de 60 Hz. Uma dupla
por cenário, sem captura/testes pesados concorrentes; não é ensaio estatístico.
FPS abaixo é 1000/média dos intervalos rAF, distinto do indicador móvel do HUD.

| Métrica (antes → depois) | Banca, parado | Figueira, percurso denso/colisão |
|---|---|---|
| FPS médio derivado do rAF | 59,3 → 57,7 | 55,6 → 56,6 |
| rAF média / p95 (ms) | 16,86/23,50 → 17,34/26,70 | 17,98/35,90 → 17,66/31,40 |
| CPU submissão média / p95 (ms) | 5,64/8,10 → 6,08/9,10 | 8,15/12,00 → 7,37/11,10 |
| GPU média / p95 (ms) | 6,17/11,80 → 8,24/20,31 | 8,11/16,80 → 8,36/20,02 |
| Calls / triângulos, quadro final | 573/433.661 → 565/429.949 | 572/514.512 → 572/514.512 |
| Física média / p95 (ms) | 0,072/0,200 → 0,082/0,200 | 0,148/0,300 → 0,103/0,200 |
| Carga inicial (ms) | 3.267 → 4.101 | 3.712 → 3.568 |
| Heap JS aproximado (MB decimais) | 157 → 139 | 123 → 148 |
| Estimativa regional (MiB) / pico leases | 33,29/4 → 33,28/4 | 40,71/5 → 40,70/5 |
| Maior long task medida / aquecimento (ms) | 112/1.393 → 100/1.863 | 100/1.885 → 112/1.662 |

O novo visual reduz oito chamadas e 3.712 triângulos no quadro local; o replay
físico mantém posição/distância final idênticas. Isso **não comprova ganho de FPS**:
GPU local e p95 pioraram nesta rodada, e carga/heap oscilam entre execuções.
Sem isolamento causal ou repetições, não atribuímos essa diferença exclusivamente
aos modelos. A CPU central já excedia o orçamento de 6 ms e continua acima;
60 FPS não é garantia. Hitches de compilação/carga inicial permanecem explícitos.
Nenhuma mudança de shaders oceânicos, população, física ou navegação global.
Recursos regionais ficam abaixo de seis leases/64 MiB; heap não equivale a VRAM.

Não foram adicionados arquivos de textura/GLB/dependências. Reutiliza-se o mapa
procedural de vidro existente; a geometria nova é código autoral agrupado por
material, com limite testado de oito meshes e 15 mil triângulos por equipamento.


## Evidência de inspeção

[Vídeo real de 26,28 s](../playtests/issue-51/equipment-gameplay.webm), 960×600,
gravado pelo Playwright sem aceleração/quadros sintéticos: três sequências locais
com corrida até o envelope de colisão e giro da câmera. A seleção de presets
entre equipamentos é explícita; não representa um percurso contínuo entre eles.
[Resultados das três inspeções](../playtests/issue-51/equipment-inspection.json):
zero erros de página, quatro regiões residentes por ponto, posição finita e
parada efetiva contra cada footprint. As capturas comparativas usam NPCs off;
o teste de inspeção e os benchmarks mantêm a população padrão.

Não repetimos o percurso costeiro integral de 22 min, medições em celular físico
ou homologação visual humana. Física, dados geográficos, streaming e contratos
costeiros não mudaram. A avaliação de reconhecimento/atualidade dos exteriores
permanece com o PO, especialmente o posto histórico e a associação Florabel.


## Verificações

[Registro objetivo e hashes](../playtests/issue-51/verification.json).
`npm run check`: **aprovado** — lint, typecheck, 209 testes Vitest/40 arquivos,
9 Python + 3 Node geográficos, GLB original/humano/animações, arquivos regionais,
distrito/costa/inventário/sons reproduzíveis e build. Após explicitar canteiros
pendentes e reforçar a asserção de descarte único, repetidos typecheck, os três
testes de equipamentos e a checagem reproduzível do inventário: aprovados.
Sem dependências alteradas. Permanece o aviso anterior de chunks acima de 500 kB.

Playwright em build de produção, **5/5 aprovados (5,8 min)**:
três exteriores/colisão/inspeção; fronteira indisponível e retry na bicicleta;
modo estático/personagem original/perfil/desmontagem; navegação MapLibre real;
fronteira pedonal/retry preservando áudio, NPCs e mudanças de ambiente.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH="$env:TEMP/trevvos-gta-playwright"
npm run test:e2e -- e2e/equipment.spec.ts e2e/streaming.spec.ts e2e/bicycle.spec.ts e2e/map.spec.ts --grep 'three researched exteriors|failed neighbor stays|bicycle envelope remains|original avatar and static|renderiza ruas reais'
# Capturas: usar os mesmos presets também no checkout baseline antes dos modelos.
$env:TREVVOS_CAPTURE_VIEWS='newsstand,police,florist'
node scripts/capture-praca-xv.mjs http://127.0.0.1:5173 after docs/playtests/issue-51
```
