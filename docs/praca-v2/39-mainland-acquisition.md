# V2.24.6 — Aquisição e auditoria continental (#129)

CI do oeste aprovada (49870835346). A aquisição no ambiente local foi
tentada, mas o DNS não resolveu api.openstreetmap.org. Este PR dispara
uma única aquisição no runner GitHub Actions na abertura do PR de
feat/129-mainland-capture para feat/127-city-mainland. Permissões
contents: read, sem segredos, sem push, sem repetição automática
em commits subsequentes. Nenhuma ativação do mapa.

O job prepara e verifica os dois catálogos, audita hashes, preservação
de geometrias e owners antigos, ausência de sobreposição entre classes
costeiras e identidade dos pontos DEM sobrepostos. Relata coordenadas,
célula, suporte terrestre e altura absoluta aproximada nas duas
extremidades do eixo da ponte. Um resultado negativo nas cabeceiras
é diagnóstico, não autorização para criar terreno ou liberar água.

Artefato mainland-candidate-129 (sete dias) contém fonte sanitizada,
preflight, auditoria e payloads candidatos, se produzidos. A fonte
ainda precisa ser fixada no repositório após inspeção. O catálogo
permanece runtimeEnabled=false, e não há novo acesso jogável nesta
entrega. Não abrir a travessia contínua sem verificar a topologia
e modelar rampas e suporte elevado separado do solo. Sem merge.

## Resultado confirmado

Job [49914326349](https://github.com/lucastrevvos/trevvos-gta/actions/runs/49914326349)
concluído com sucesso. Captura real, geração, reprodução e auditoria
aprovadas: 38 regiões, 3577 feições únicas, 3500 owners,
242945 amostras canônicas; erro máximo ENU 0,3133 m e de
distância 0,2560 m. 95 vias próximas à cabeceira continental.
Ambas as extremidades estão em terra mapeada, com DEM aproximado
de 19,58 m (ilha) e 19,08 m (Continente). Não são alturas aferidas
do tabuleiro. O manifesto mainland-capture-129.json fixa os hashes.
Artefato [17052998494](https://github.com/lucastrevvos/trevvos-gta/actions/runs/49914326349/artifacts/17052998494)
expira em 23/12/2026; guardar cópia local.

Restaurar o pacote exato sem nova requisição:
```sh
python scripts/geography/import_mainland_artifact.py caminho/mainland-candidate-129.zip
```
O importador verifica o hash do ZIP, nomes, fonte e DEM, não sobrescreve
arquivos divergentes e não habilita a variante. A fonte binária
ainda não está commitada; a próxima integração deve usar esse pacote.
