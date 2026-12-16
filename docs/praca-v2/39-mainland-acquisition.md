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
