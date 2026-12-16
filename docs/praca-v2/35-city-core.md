# V2.24.2 — Núcleo V2 no mapa regional (#121)

Em /summer-floripa, os edifícios completos V2 são substituídos por
seus modelos detalhados apenas quando ID, versão e geometria coincidem
com o payload regional. A Catedral, Palácio e Figueira têm essa
correspondência verificada no catálogo 0:0. A propriedade da célula
evita duplicação; os footprints regionais continuam na colisão.
A Figueira usa o raio conservador V2 (4,85 m) e o nível leve de folhas
quando solicitado. O descarte acompanha o lease regional.

O terreno regional recebe a grade artística V2 dentro de seu recorte
e mistura suave em uma faixa de 12 m na borda; fora dela é inalterado.
A origem e altitude de referência precisam coincidir. A função de solo
é compartilhada pelo renderer regional e física, embora a malha de
4 m seja uma aproximação da grade V2 de 2 m. Fundações usam amostras
regionais; a revisão visual de contato, rampas e transição permanece
pendente. Não é nova medição do relevo. A máscara costeira e guardas
de streaming continuam independentes.

Compare /summer-floripa?core=off com o núcleo novo. A rota independente
/praca-xv-v2/explore permanece intacta. Pavimentos, escadas, mobiliário,
NPCs de tráfego, semáforos, patinetes e missões V2 ainda não foram portados.
Sem nova aquisição de geografia ou extensão do catálogo nesta entrega.
Testes escritos de bordas da grade e correspondência dos registros reais.
CI e teste de percurso completo pendentes. Sem merge.
