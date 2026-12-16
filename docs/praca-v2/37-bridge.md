# V2.24.4 — Ponte Hercílio Luz: travessia isolada (#125)

Nova rota /summer-floripa/bridge, laboratório experimental independente.
O eixo OSM way/687688904 v15 foi extraído sem alterar coordenadas do
snapshot versionado em scripts/geography/district-source.json (ODbL).
Origem e datum locais preservados. As referências do vão central
(339,471 m), viadutos insular (259,080 m) e continental (222,504 m)
constam no [GRANTE/UFSC](https://grante.ufsc.br/HISTORICO_arquivos/ponte/ponteinicial.html).
A [restauradora](https://www.teixeiraduarteconstrucao.com.br/projetos/reabilitacao-e-restauro-da-ponte-hercilio-luz/)
registra altura livre de 30,8 m. O [MPC-SC](https://www.mpc.sc.gov.br/noticias/centenario-da-ponte-hercilio-luz-evidencia-importancia-da-fiscalizacao-dos-recursos-publicos-e-atuacao-do-mpc-sc/)
registra extensão aproximada de 822 m. Torres de 75 m conforme
relatório Teixeira Duarte de 2019. A largura útil de 12 m e perfil
vertical suave entre 18 e 31 m são escolhas artísticas, não medidas.
Não é reprodução de engenharia nem simulador de regras reais.

Carro arcade existente (80 km/h), quatro contatos, suporte físico
somente no corredor elevado, guarda conservadora de raio e extremos,
mar visual, torres e treliças instanciadas. HUD de velocidade e
distância, W/A/S/D, Shift+S ré. A travessia começa 5 m após a extremidade
insular; reiniciar é ação explícita. Sem teleporte durante o movimento.
A rota não contém terreno continental nem libera água no mapa regional.
O eixo oeste excede a guarda regional de 1500 m. Próximo: adquirir
dados completos do Continente, revalidar projeção e máscara, modelar
aproximações e integrar suporte multicamada antes de abrir a ligação.

Testes escritos: eixo pinado, altura, rejeição lateral, travessia
com controle por waypoints em unidade e smoke de movimento/reinício
no Chromium. A CI da expansão inicial e núcleo V2 passou. CI oeste
e nova travessia ainda precisam de confirmação. Sem homologação
visual ou de condução completa pelo usuário. Sem merge.
