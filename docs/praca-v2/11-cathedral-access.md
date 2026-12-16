# V2.10 — Catedral: assentamento e acesso central (#73)

Relato do PO na homologação V2.09: base cinza alta e igreja inacessível.
O datum anterior era 36,7416 m, obtido pelo máximo de todo o footprint.
Na entrada central o DEM era 23,7853 m: fundação de 12,9563 m e porta
a mais 0,42 m. Valores do modelo, não de levantamento.

## Referências e intervenção
- OSM pinado: Catedral way/131337293, escada central way/670006862
  (width=2 m), outras escadas way/673890681 e way/673890682, caminhos
  way/673890684 e way/673890687. A fachada frontal permanece a aresta 0–1.
- Site oficial https://www.catedralflorianopolis.org.br/boasvindas confirma
  escadarias e rampa lateral. IHGSC
  https://ihgsc.org/acervo-fotografico/vista-da-praca-xv-de-novembro-com-a-catedral-metropolitana-ao-fundo/
  documenta o acesso histórico. Não há cotas medidas disponíveis.
- Piso da igreja provisório = cota DEM no centro da fachada + 0,08 m.
  A malha artística reinterpola a grade original em 2 m; limita cotas
  altas próximas ao footprint, com transição de 3 a 7 m. Pode afetar
  superfícies e bases de edificações adjacentes nesse entorno imediato.
  Não sobe o solo original, não altera o DEM pinado ou a rota técnica.
  A arte e física usam a mesma triangulação. Não é correção topográfica
  validada; cortes/retornos na lateral e fundos requerem inspeção.
- Escada central: 9 degraus aproximados ao longo do segmento OSM, 2 m de
  largura; amostras do relevo determinam os topos. A física usa esses
  mesmos topos e preserva limite de passo de 0,22 m e contorno sólido.
  As portas começam perto do piso. Interior e rampa lateral continuam
  não implementados; as demais escadas ainda não têm geometria.
- Palácio não recebe tratamento especial nesta etapa; verificar no
  próximo playtest se apresenta a mesma patologia de fundação.
- Novos testes: malha e interpolação, cota frontal, treads físicos e
  renderizados, subida com updatePlayer e bloqueio da igreja. CI roda
  novamente os testes Chromium de exploração e captura da Catedral;
  não há ainda percurso completo da praça à Catedral com teclado em
  Chromium. Sem benchmark GPU real ou aceite humano. Sem merge.
