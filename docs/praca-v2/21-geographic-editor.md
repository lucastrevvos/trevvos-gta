# V2.18.2 — Trevvos Geographic Editor (#93)

Acesse /praca-xv-v2/editor. Ferramenta independente da exploração 3D.
O snapshot survey.json é somente leitura. Não existem objetos novos
incluídos automaticamente no cenário.

## Fluxo de trabalho

1. Abra um PNG, JPEG ou WebP de até 20 MB que possua autorização
   para derivação. Informe a fonte, data e licença/autorização.
   Não há download automático de imagens, integração Google Maps
   ou upload a servidor.
2. Selecione Calibrar imagem. Clique em uma referência identificável
   na imagem e depois na mesma posição na planta OSM. Repita com
   pelo menos três pontos não colineares. Use quatro ou mais pontos
   bem distribuídos. O ajuste afim por mínimos quadrados indica RMS
   e erro máximo nos pontos usados; com três pontos o resíduo pode
   ser zero sem a imagem ser espacialmente precisa. Conferir outros
   pontos independentes e a data da referência. Imagens inclinadas
   ou com distorção de perspectiva podem exigir ortorretificação.
3. Ajuste a opacidade e o zoom. Clique na planta em modo inspeção
   para centralizar. O eixo X aponta para leste, Z para sul.
4. Selecione tipo de objeto e Desenhar. Árvores, palmeiras, bancos,
   postes e lixeiras são pontos; cercas são linhas; canteiros,
   polígonos. Clique nas posições reais visíveis, não em posições
   aleatórias. Conclua a geometria linear/poligonal.
5. Preencha medidas (0 = desconhecida), orientação, fonte, data,
   incerteza em metros e notas. A classificação observado/estimado/
   pendente não representa aprovação de integração no jogo.
6. Salve a proposta, revise pelo inventário e exporte JSON. Não há
   persistência automática. Reimportação valida esquema, origem,
   limites, geometria básica, fontes, datas e IDs únicos. Imagem
   original fica separada; reabra o mesmo arquivo e confira sua
   identidade (nome/dimensões não são prova criptográfica).
7. Na V2.18.3, validar referências e geometrias antes de modelar.
   Nenhum objeto vira colisor ou modelo 3D nesta entrega.

## Validação e limitações

Testes unitários de transformação afim, degeneração, residual,
esquema e round-trip. Smoke Playwright desenha, exporta e reimporta
uma árvore fictícia de teste, não parte da praça real. CI e
homologação pendentes; não houve teste em navegador local.

A ferramenta registra proveniência, não certifica licenças ou
precisão. Não resolve o acesso às ortofotos nem substitui vistoria.
Não há reconstrução automática, ortorretificação, auto-identificação
de árvores, polígonos com furos, análise topológica completa ou
sistema de aprovação. Nenhum merge.
