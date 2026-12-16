# V2.18.5 — Mobiliário urbano (#99)

Enquanto aguardamos o levantamento municipal, criamos modelos procedurais
originais de banco com ripas e suportes, poste ornamental e lixeira.
São representações estilizadas, não réplicas medidas da Praça XV.

- No editor, desenhar ponto, informar comprimento (eixo X local), largura
  (eixo Z local), altura, rotação em graus na planta, fonte, data, incerteza
  e estado observado. Exportar JSON e importar na inspeção gráfica.
- Seleção explícita de cada proposta. A revisão verifica dimensões por
  categoria, perímetro da praça e possível sobreposição com edificações.
  Avisa sobre caminhos, árvores, monumentos, terreno desnivelado e
  possíveis duplicidades no inventário. Não é vistoria ou garantia de
  acessibilidade. Fonte e autorização permanecem responsabilidade do autor.
- Modelos usam a âncora e rotação do JSON; dimensões escalam o envelope
  estilizado. O centro da base acompanha o terreno artístico/caminhável;
  não reproduz fundações individuais em superfícies desniveladas.
  Postes não emitem luz. Nenhum banco é interativo.
- Nenhuma posição real nova foi inventada. Sem publicação automática,
  colisores adicionais, alteração do jogo ou merge.
- Testes de geometria e integração escritos; browser usa banco sintético,
  somente para inspeção. CI anterior #98: checks aprovados, smoke em
  andamento na primeira consulta. CI desta etapa pendente.
