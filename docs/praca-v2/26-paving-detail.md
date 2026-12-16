# V2.18.7 — Pavimento e mosaicos (#103)

## Referências

- [UFSC/DAC — currículo de Hassis](https://dac.ufsc.br/hassis-curriculum-vitae/) registra desenhos de 1965 motivados no folclore ilhéu, em mosaico português.
- [CREA-SC — As Calçadas de Hassis](https://portal.crea-sc.org.br/as-calcadas-de-hassis-em-exposicao-no-espaco-cultural-do-crea/) confirma o trabalho em petit pavé na Praça XV.
- [Diário Catarinense — Lucas e Erwin](https://www.clicrbs.com.br/sites/swf/dc_floripa344/lucas_erwin.html) registra 47 painéis.
- [FloripAmanhã — preservação da obra](https://floripamanha.org/2013/04/obra-desenhada-por-hassis-na-praca-15-de-novembro-sera-preservada-pelo-municipio/) documenta o contexto patrimonial.

Não temos localização, estado atual ou reprodução autorizada de cada painel. Não atribuímos motivos inventados a Hassis. Solicitar ao SEPHAN catálogo, planta, fotos ortogonais e condições de uso; conferir em campo. Nenhuma imagem externa foi incorporada.

## Implementação

- Textura procedural original com pedras pequenas mais claras, variação escura, bordas menos arredondadas, juntas mais claras e relevo visual reduzido. Mapa de cor sRGB e bump em UV métrica (2 m por repetição); escala artística, não medida.
- Mesma máscara de caminhos OSM, largura, geometria e relevo existentes. Sem mudanças físicas ou expansão da pavimentação.
- Em /praca-xv-v2/preview: comparação entre material detalhado, material anterior e estudo geométrico autoral de losangos. O estudo é uma amostra repetida, não a disposição real da arte histórica; nunca é ativado na exploração.
- Texturas alternativas geradas sob demanda, reutilizadas e descartadas ao desmontar a cena. O padrão jogável é o material detalhado sem desenhos históricos.
- Testes de determinismo, textura, geometria, cache e comparação Chromium escritos. CI e homologação visual pendentes; sem medição GPU local ou merge.
