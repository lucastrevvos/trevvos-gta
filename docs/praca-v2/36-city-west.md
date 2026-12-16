# V2.24.3 — Expansão oeste (#123)

O PO priorizou expansão territorial e adiou KM One. Esta etapa prepara um
segundo catálogo regional, sem modificar os 22 payloads costeiros anteriores.

## Execução local
```sh
npm ci
npm run city:prepare
npm run city:check
npm run dev
```
Abrir http://127.0.0.1:5173/summer-floripa?district=west&start=car.
Sem district=west, mantém-se o catálogo anterior. Os arquivos gerados
em public/data/graphics-lab/coastal-west/ são descartáveis e ignorados pelo Git.

## Geografia
Oito células adicionais: -3:-1, -3:-2, -4:-1, -4:-2, -5:-1,
-5:-2, -3:0 e -4:0. Total de 30 células de 256 m (1,96608 km²
nominais, não área de terra). A guarda de 1.500 m e a origem
WGS84 permanecem. Os dados de 13/12/2026 já adquiridos cobrem
a cabeceira insular; nenhuma aquisição nova ou chamada externa.
O DEM usa os mesmos dados pinados, com amostras novas a 4 m e
halos de 128 m. Amostras canônicas anteriores prevalecem.
A máscara dirigida de costa é recalculada para o domínio ampliado;
água e desconhecido continuam bloqueados. Sem tabuleiro elevado
da ponte, travessia, ou suporte físico criado sobre a água.

A auditoria preliminar do grafo OSM sem mão única (arcade) encontrou
conexão de 1.454,97 m entre um nó a até 100 m da origem e o nó
7173332269 (-48.5614704, -27.5927438), na aproximação à ponte.
Isso não é rota legal de trânsito nem percurso jogável homologado.
O novo teste de catálogo exige amostras de terra a cada metro
ao longo de uma conexão por nós reais, excluindo pontes e túneis.
Se o teste falhar, não declarar a aproximação validada.

## Validação
Geração offline e verificação de reprodução byte a byte; hashes,
identidade do datum, ownership antigo, amostras DEM antigas,
máscaras sem sobreposição de terra/água e conexão em grafo.
Smoke Chromium do catálogo oeste verifica carga inicial com carro,
não condução completa até a ponte. Mantém seis leases.
A CI executará a preparação e os testes; nenhuma execução local
do gerador ou homologação visual foi concluída nesta entrega.
O PR anterior do núcleo permanece em CI. Não houve merge.
