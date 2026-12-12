# G6 — orçamento e diário técnico

Baseline imutável: `7a056877b26cab8e175abde592a8b433e51c076c` (PR #33).
Antes de ampliar, três repetições intercaladas do replay de colisão a 60 Hz,
1280×800 DPR1, Chromium/D3D11, perfil balanced, mesmo avatar/câmera/sol.
Dados brutos: `docs/playtests/issue-34/baseline/`.

| Amostra | GPU média / p95 ms | Calls | Triângulos |
| --- | --- | --- | --- |
| Otimizado 1 | 5,843 / 11,439 | 380 | 302.971 |
| Exaustivo 1 | 7,813 / 14,879 | 298 | 593.687 |
| Otimizado 2 | 5,667 / 9,623 | 380 | 302.971 |
| Exaustivo 2 | 7,508 / 14,194 | 298 | 593.687 |
| Otimizado 3 | 8,282 / 15,704 | 380 | 302.971 |
| Otimizado low | 5,104 / 8,546 | 280 | 188.026 |

A regressão de +45,5% da #32 não se reproduz consistentemente. A dispersão
impede atribuí-la somente a LOD. Partições/proxies reduzem triângulos, mas
aumentam submissões; no replay há transições e duas geometrias durante fades.
Low remove sombras e reduz DPR máximo (DPR1 nesta medição), mantendo LOD:
reduz 100 calls e 114.945 triângulos, demonstrando custo do passe de sombras.
Não desativamos sombras nem simplificamos os três marcos para esconder custos.

Orçamento de investigação para a expansão mínima: GPU média ≤12 ms, p95 ≤24 ms;
CPU física média ≤1 ms, p95 ≤2 ms; CPU render média ≤6 ms, p95 ≤12 ms;
≤650 calls / ≤650 mil triângulos balanced; até 6 regiões residentes (incluindo
dependências), 2 cargas concorrentes, 1 construção por vez; até 12 MiB de
payload regional residente e heap aproximado ≤256 MiB após aquecimento.
Carga inicial ≤5 s quente; construção regional medida e explicitada separadamente.
Esses tetos são critérios desta máquina, não garantia de 60 FPS ou VRAM.
Se excedidos persistentemente, reduzir o entorno/prefetch antes de expandir área.

## Validação pendente

Resultados da expansão, fontes, contratos, limitações e comandos serão registrados
neste documento junto com as evidências reais antes da abertura do PR.
