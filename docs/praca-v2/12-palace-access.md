# V2.11 — Palácio Cruz e Sousa (#75)

O PO aceitou funcionalmente a Catedral na V2.10 e apontou a mesma base cinza no Palácio. No modelo original, o footprint OSM way/150819853 cobre cotas 15,3633–21,0989 m; o datum máximo + 0,08 produzia fundação de até 5,8156 m.

## Correção
- Mantém footprint, âncora, altura OSM 10 m e colisores sólidos. Na fachada voltada à praça, aresta 3, escolhe o vão central do modelo existente como porta externa provisória. Não é posição arquitetônica certificada.
- Cota de referência 17,4317 m (DEM naquele ponto), piso 17,5117 m. Plataforma artística local aproxima o terreno desse nível até 3 m do footprint e transita suavemente até 8 m, sem alterar DEM original nem inspeção técnica. O terreno pode subir ou descer no entorno imediato, inclusive jardins e passeios; validar laterais e fundos. O mesmo campo alimenta malha, pavimento, objetos e física. Preserva grade e escada da Catedral.
- Porta estilizada começa 0,02 m acima do piso; diferença aproximada de 0,10 m em relação à plataforma. Não abre interior.
- Testes de regressão para cotas e transição, subida e colisão usando updatePlayer; captura Chromium existente do Palácio. Testes e inspeção gráfica ainda pendentes de CI e homologação. Não houve execução local nem medição GPU real.

## Próxima etapa proposta
Superfícies viárias no recorte já disponível, sem expansão. Há oito registros com surface=asphalt: trechos da Rua Arcipreste Paiva, Praça XV de Novembro, Rua dos Ilhéus, Rua Tenente Silveira e Rua Fernando Machado. Distinguir ruas surface=sett, paving_stones e outros materiais, usar largura tagueada ou estimativa explícita, recortar no DEM, criar encontros coerentes, calçadas e travessias apenas quando sustentadas por dados. Não introduzir carros ou tráfego antes de aprovar a malha viária. Não iniciar nesta PR.
