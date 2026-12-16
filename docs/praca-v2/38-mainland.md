# V2.24.5 — Continente: catálogo candidato (#127)

A expansão oeste (30 células) teve CI aprovada: 49870835346.
A CI inicial da ponte falhou por lint React; corrigido em
95a2846c9ce0fd93593a733779f75958d56154c4. Não confundir o
laboratório isolado com travessia contínua.

O snapshot anterior termina em longitude -48,569; a extremidade
continental do eixo da ponte fica em -48,5699129. A cobertura
integral do Continente exige uma nova aquisição. Esta etapa cria
um pipeline explícito para a ampliação, sem alterar o runtime.

## Aquisição única (rede necessária)
```sh
npm run city:acquire:mainland
```
Alternativa: importar um XML OSM com o bbox exato do script:
```sh
python scripts/geography/prepare_mainland.py --osm caminho.osm
```
Bbox [-48.577,-27.604,-48.543,-27.581], uma requisição limitada
à API oficial do OSM, sem retries automáticos. Conserva IDs, versões,
geometrias, tags permitidas, relações e SHA-256 do XML; remove
metadados dos colaboradores. Rejeita geometrias incompletas,
alteração do eixo pinado da ponte e ausência de vias continentais
próximas. Não se executa automaticamente na CI.

## Preparação offline
```sh
npm ci
npm run city:projection:mainland
npm run city:prepare:mainland
npm run city:check:mainland
```
Oito novas células (-6 a -9, z -1 e -2), total candidato de 38
(2,490368 km² nominais, inclui água). Datum e origem existentes.
Envelope candidato de 2500 m; auditoria independente ECEF/ENU e
Vincenty amostra cantos/centros e halos, limite de erro de 1 m.
A extensão usa o mesmo DEM pinado, sem extrapolação.
Gera máscaras costeiras de faces dirigidas, payloads e hashes;
preserva IDs e proprietários das regiões anteriores. A nova captura
é coerente para costa e água; pode mudar as máscaras antigas.
O gerador recusa dados incompletos ou divergência de preflight.
Candidato fica em coastal-mainland, ignorado pelo Git, e com
runtimeEnabled=false. O parser atual não aceita a variante.
Não se aumenta a guarda de 1500 m no jogo.

O próximo gate é auditar as máscaras e as aproximações, ajustar
a altura da ponte ao solo apoiado, implementar suporte elevado
multicamada e testar ida/volta contínua sem teleportes. O
pipeline foi escrito, mas a captura real e a geração completa
do candidato ainda não foram executadas nesta entrega.
Não há novo território jogável nesta etapa. Sem merge.
