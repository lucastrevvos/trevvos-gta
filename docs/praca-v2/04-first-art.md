# V2.03 — Primeiro estudo artístico (#59)

PO autorizou em 16/12/2026 seguir sem aprovação intermediária até os primeiros
gráficos testáveis. A cena é independente, empilhada sobre V2.02. Rota
/praca-xv-v2/preview; /terrain e planta permanecem disponíveis.
Não é a praça inteira reconstruída, não é gameplay, nem qualidade homologada.

## Referências e interpretação
- [CREA-SC](https://portal.crea-sc.org.br/as-calcadas-de-hassis-em-exposicao-no-espaco-cultural-do-crea/):
  documentação do petit-pavé de Hassis em 1965. Não copiar os desenhos
  autorais ou inventar a posição dos painéis. Material de pedras neutras,
  juntas e relevo original, sem motivos figurativos.
- [OCP, fotografia de 2024](https://ocp.news/cotidiano/pesquisadores-revelam-a-origem-da-figueira-da-praca-xv-em-floripa)
  e [ND, fotografia de 2020](https://ndmais.com.br/meio-ambiente/arvores-e-plantas-nas-pracas-e-parques-publicos-de-floripa/):
  copa ampla, raízes expostas, ramos horizontais e calçamento irregular.
  Somente referência visual; nenhuma fotografia incorporada.
- [Árvores monumentais, figura 4, p. 91](https://downloads.editoracientifica.com.br/books/978-65-5360-362-2.pdf#page=91)
  informa altura de 13 m e DAP de 3,10 m. O tronco tem envelope aproximado,
  copa e posições individuais dos ramos são interpretação artística, não scan.
- [UFSC, genoma 2024](https://noticias.ufsc.br/2024/05/pesquisadores-da-ufsc-finalizam-sequenciamento-genetico-da-figueira-da-praca-xv/)
  e [Prefeitura, obra 2026](https://floripa.sc.gov.br/radio/noticia.php?id=86).
  Não afirmar espécie do tag OSM como verificada. Escoras atuais não
  modeladas: reforma em andamento, sem implantação georreferenciada disponível.

## Implementação
Malha DEM existente e coordenadas preservadas. Máscara 1024² em espaço
métrico: somente footway/path/pedestrian que intersectam a praça, recortados
ao polígono OSM; largura publicada quando válida ou 2,2 m estimados.
Não há piso integral inventado. Azulejo de 2 m, textura procedural 512²,
células irregulares de aproximadamente 9 cm, juntas, mapa de relevo e
variações discretas de pedras. Texturas originais MIT, sem fotos.
Áreas sem informação ficam neutras, não são terra/grama confirmadas.
Figueira posicionada em node/5711754286, raiz acompanha DEM, tubos afilados,
folhas individuais instanciadas, iluminação direcional/sombras 2048²,
hemisférica e ACES. Câmera de inspeção próxima ao nível humano e vista superior.
Outras árvores, canteiros, mobiliário, monumentos, arquitetura, jogador e
colisão não entram neste primeiro estudo. Modelagem dos suportes pendente.
Sem serviços pagos ou dependências novas. Mantida atribuição original
OSM ODbL e DEM Mapzen/Tilezen. Testes de âncora e materiais determinísticos,
limites de quantidade e geometria. CI não substitui teste visual real.
