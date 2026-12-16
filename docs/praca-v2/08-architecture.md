# V2.07 — Arquitetura do entorno (#67)

PO autorizou continuidade; V2.06 CI 49737878035 aprovada. Branch empilhada,
sem merge, sem alteração da geografia ou DEM.

- Catedral way/131337293: corpo no contorno OSM, fachada baseada na aresta
  0–1 do estudo anterior, três pórticos estilizados, relógio e duas torres
  dentro do polígono. Altura de torre 27 m é estimativa artística.
- Palácio Cruz e Sousa way/150819853: OSM informa pink, neoclassicism,
  dois pavimentos e altura 10 m; fachadas rosas com pilastras, arcos,
  molduras e balaustradas simplificadas. Não são réplicas de ornamentos.
- 41 outras edificações inteiramente cobertas pelo DEM: volumes neutros,
  sem alegar desenho real de fachada; altura OSM quando válida, níveis ×3 m
  ou fallback 9 m. 37 dos 80 registros do recorte não modelados por
  cobertura incompleta (incluindo três building:part). Sem extrapolação.

Referência artística e estudo anterior: src/features/graphics-lab/landmarks.ts
e docs/graphics-lab/refinement-25.md, sem reutilizar assets externos ou
fotografias. Geometria autoral, procedência separada da base OSM ODbL.

Ancoragem original, fundações seguem amostras do DEM, topo nivelado
pela maior cota amostrada no contorno e interior. Altura do piso não é
cota medida; desníveis podem produzir fundações altas. Triangulação
com contornos e eventuais furos; fachadas sobrepostas 1–7 cm para evitar
z-fighting, sem mover a base. Cores por vértice em um mesh por edifício,
um material compartilhado. Coberturas de contexto simplificadas.
Catedral e Palácio possuem foco individual; toggle de arquitetura permite
comparação na mesma câmera com V2.06. Capturas do Chromium previstas.
Testes de identidade, vértices, cobertura DEM e alturas. Não executei
localmente; CI e homologação visual pendentes. Sem personagem,
mobiliário inventado ou expansão de mapa.
