# V2.24.7 — Travessia contínua experimental (#131)

A rota /summer-floripa?district=mainland&start=car abre as 38
regiões da aquisição #129, com o carro inicial na Praça XV.
Não há teleporte nem nova sessão ao entrar na ponte. O cenário
isolado /summer-floripa/bridge e catálogos anteriores permanecem.

## Executar localmente

```sh
npm ci
python scripts/geography/import_mainland_artifact.py caminho/mainland-candidate-129.zip
npm run dev
```

O ZIP auditado tem SHA-256
b81eb441fda0204935b6478c2d2fefc4a42ad6334ab52c9647ceec52005a1a55.
A fonte e payloads ainda não estão no Git; conservar a cópia do ZIP.
O artefato GitHub 17052998494 expira em 23/12/2026.
O runtime aceita a variante experimental somente se o hash do catálogo
for exatamente 0c4e6527dce4eeed8121786dfec06edec4228718433737e1ea097cc6f9a41509.
O manifesto de origem continua runtimeEnabled=false; esta autorização
é opt-in e limitada ao pacote auditado, não altera o arquivo.
Tiles e máscara mantêm verificação individual de integridade.

## Física e renderização

Eixo OSM real (aproximadamente 817,54 m de polilinha), tabuleiro
artístico de 12 m e perfil vertical aproximado entre os níveis
DEM das cabeceiras (19,58 m e 19,08 m absolutos) com elevação
suave central. Primeiros/últimos 12 m interpolam a superfície
terrestre residente e o tabuleiro. O terreno regional continua
separado do tabuleiro elevado. A malha visual usa o perfil
longitudinal estilizado; a transição real da física usa também
as amostras locais, de modo que pequenos desvios visuais ainda
são possíveis. Não é uma medição estrutural da ponte.
O ribbon original da via elevada não é duplicado no chão.
Somente o automóvel pode usar a camada elevada nesta versão;
o carro não pode entrar pelas laterais, sair pelos lados ou
desembarcar no tabuleiro. Guardas de água são ignoradas apenas
no contexto da física do carro já no corredor, com guarda lateral,
quatro contatos e validação de portal; pedestres/bicicletas e
colisores físicos e de streaming não são liberados.
Suporte de tabuleiro depende de tile residente pronto; mantém seis
leases regionais e o orçamento existente. A ponte instanciada é
uma estrutura fixa da sessão, não conta como tile.
A aproximação por ruas existentes é livre, sem rota GPS automática.

## Validação

CIs da ponte isolada (#126) e preparação continental (#128) verdes;
aquisição #129 aprovada. Testes novos escritos: ida e volta desde
antes da cabeceira até depois da outra, proteção lateral e tile
indisponível; teste com os dados reais restaurados e os mundos
regionais, smoke Chromium do carro inicial. O job dedicado restaura
o ZIP via GitHub Actions sem fazer nova captura OSM.
O teste de travessia com dados reais usa os tiles do corredor
residentes em fixture, não reproduz o ciclo de descarregamento de
uma condução manual inteira desde Praça XV. A viagem completa
Praça XV–Continente na mesma sessão ainda requer homologação.
CI nova pendente; sem merge e sem KM One.
