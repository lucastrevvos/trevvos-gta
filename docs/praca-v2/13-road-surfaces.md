# V2.12 — Superfícies viárias (#77)

## Gate
O PO confirmou o Palácio arrumado e autorizou seguir. O workflow anterior
não incluía as bases das PRs #74/#76; a lista de bases e as condições de
smoke visual foram atualizadas nesta branch. Não equivale a CI aprovada.

## Implementação
- Oito registros OSM asfaltados, recortados à mesma malha: Rua Arcipreste
  Paiva, Praça XV de Novembro, Rua dos Ilhéus, Rua Tenente Silveira e Rua
  Fernando Machado. Distinção de sett e paving_stones para vias
  cadastradas. Superfície sem material conhecido ou apenas paved não
  é classificada como asfalto.
- Centroline original; largura tagueada ou estimativa explícita (3 m por
  faixa, ou fallback pela classe). Junções arredondadas, resolução por
  centroline mais próxima e máscara de classe exclusiva. Máscara 2048
  no recorte de 228 x 264 m; recorta a praça e footprints de edifícios,
  monumentos e equipamentos. Não representa levantamento de bordas,
  pistas elevadas ou geometria oficial de cruzamentos.
- Texturas procedurais autorais de asfalto, paralelepípedos e pedras,
  aplicadas sobre a mesma triangulação artística V2.11, offset visual
  de 12 mm, sem novos colisores ou alteração de altura física. Preserva
  pavimento e jardins existentes, com seus offsets superiores.
- Três meshes partilham uma geometria. Texturas descartadas pelo
  lifecycle existente. Modo técnico e dados DEM/OSM intactos.
- Preview permite alternar ruas para comparação e captura Playwright.
  Testes unitários verificam IDs, posição, recorte, máscaras exclusivas,
  materiais e alinhamento à grade. CI/inspeção visual pendentes.

## Aceite
Caminhar pelas ruas e transições, verificar continuação da praça, ausência
de ruas atravessando monumentos/edifícios e recorte, textura e performance.
Não introduz calçadas, guias, faixas, tráfego, sinalização ou expansão.
Próxima etapa V2.13: calçadas e meios-fios com travessias mapeadas.
Sem merge.
