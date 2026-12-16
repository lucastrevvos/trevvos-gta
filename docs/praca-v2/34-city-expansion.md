# V2.24.1 — Summer Floripa: expansão jogável do Centro (#119)

O PO aceitou a etapa anterior como molde. V2.23 (KM One) adiada por decisão
explícita. Prioridade: área jogável, continuidade e streaming; acabamento depois.

## Primeiro recorte ampliado

Nova entrada /summer-floripa, com a sessão regional já implementada no
Graphics Lab, dados costeiros locais e carro arcade portado da V2.19.2.
O catálogo ativo contém 22 células de 256 m, incluindo Centro Histórico,
Largo da Alfândega, Mercado Público e corredor até Beira-Mar Norte.
O corredor pedonal anterior medido no grafo OSM é 1.610 m até a orla
próxima à Praça Esteves Júnior. Não é uma rota de carro homologada.
As células representam 1,44 km² nominais antes de recorte costeiro,
lacunas e bordas: não significa 1,44 km² de terra acessível.
Reutilizamos o catálogo anterior; nenhuma nova aquisição OSM.

- Origem WGS84 e escala regional preservadas.
- Até seis regiões residentes; carga sob demanda, prefetch, descarte e
  guardas de região/água já existentes. Falhas não autorizam andar no vazio.
- Caminhada, corrida, bicicleta, mar, ambiente e minimapa regionais preservados.
- Carro compacto com suspensão arcade, 80 km/h nominal em via, 52 em
  pavimento e 36 fora do pavimento; classificação usa apenas vias dos
  dados regionais residentes, não o pequeno recorte V2. Larguras estimadas.
- Vaga experimental derivada de uma via motorizável próxima, com quatro
  contatos apoiados, colisores livres e espaço. Se não houver candidato,
  não inventamos carro em área sem suporte. Veículos estacionados ficam
  invisíveis quando região não residente, preservam coordenadas e reaparecem
  quando há suporte. Regras de modalidade permanecem para pedestres e
  bicicletas; carro ignora restrições modais, mas não água e obstáculos.
- E interage com veículo próximo; W/A/S/D, Shift+S ré. A opção
  /summer-floripa?start=car inicia uma nova sessão diretamente no carro
  se houver vaga válida. Não é teleporte durante a exploração.

## Escopo e limitações

A cidade usa a arte regional simplificada do laboratório. A Praça XV
detalhada permanece na rota /praca-xv-v2/explore, sem alteração de geometria.
A navegação entre as duas experiências recarrega a página; não há ainda
junção contínua do núcleo detalhado com o streaming nem migração de
patinete, tráfego NPC V2, semáforos V2 ou missões V2. O ambiente/pedestres
do laboratório regional continuam disponíveis. Sem integração KM One.
Próxima etapa: integrar o núcleo V2 ao mundo regional preservando
coordenadas/terreno/colisores e consolidar as sessões.

Fontes: [catálogo anterior](../graphics-lab/coast-48.md), OSM/ODbL,
Mapzen/Tilezen, USGS/NOAA e avisos existentes. Sem serviços pagos.
Sem alegação de novos bairros, ponte ou ilha inteira modelados.

## Validação

Testes sintéticos de classificação regional, deslocamento além do
limite V2 e falta de suporte. Smoke Chromium com catálogo real e
início no carro, entrada em movimento e captura. Escritos, ainda não
executados localmente. Tráfego e semáforos anteriores CI verde; missões
em execução na consulta inicial. CI desta entrega e condução de
ponta a ponta ainda pendentes. Sem merge.
