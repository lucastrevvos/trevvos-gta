# V2.18.3 — Revisão de canteiros e grades (#95)

O PO autorizou continuar; CI V2.18, V2.18.1 e V2.18.2 aprovadas.
Pesquisa adicional encontrou fontes históricas e a revitalização municipal
iniciada em setembro de 2026, mas não obteve a geometria contemporânea
autorizada dos canteiros e grades. Nenhuma posição foi inventada.

## Como usar

- Na rota /praca-xv-v2/editor, desenhar contornos e linhas somente
  com referência autorizada; registrar fonte, data, incerteza, medidas
  e estado observado. Exportar JSON.
- Na rota /praca-xv-v2/preview, importar paisagismo (JSON). O importador
  valida esquema e origem; não modifica survey.json. Selecionar cada
  proposta individualmente. Somente objetos declarados observados,
  com geometria simples dentro do limite OSM e altura de grade
  informada, são elegíveis. A classificação e licença não são verificadas
  automaticamente. Avisos de proximidade/conflito com caminhos,
  equipamentos, monumentos e árvores requerem revisão humana.
- Comparar a camada proposta ligada/desligada na mesma câmera.
  Canteiro: triangulação subdividida, adaptada aproximadamente à malha
  artística, cobertura verde estilizada. Grade: postes e dois
  travessões verdes instanciados, espaçamento inferido até 0,8 m;
  contorno e altura vêm do JSON. Aparência não é reprodução certificada.
- Até 40 objetos simultâneos, máximo 200 vértices por objeto e 350 m
  de perímetro/comprimento. Subdivisão de superfície limitada por
  orçamento de triângulos. Nenhuma persistência ou publicação automática.
  Não altera exploração, colisores, caminhos NPC ou geografia original.
- Testes de geometria, relevo e importação browser usam somente fixture
  sintética, sem atribuí-la à praça real. CI e homologação pendentes.

## Bloqueio da fidelidade real

Precisamos da planta atual ou levantamento próprio autorizado (fotos,
medidas e pontos de controle), de preferência também do diagnóstico
arbóreo e do cadastro municipal. Uma imagem aérea sozinha pode não
mostrar o chão sob as copas. Solicitar dados ao GeoPortal/FLORAM;
alternativamente, levantamento a pé por setores, com fotos e medidas.
Fontes históricas não substituem vistoria atual. Não enviar pedidos
externos automaticamente nem usar imagens de Google Maps para derivação
sem autorização. A etapa seguinte deve priorizar a aquisição dos dados
e a homologação da camada antes de integrar à física.
