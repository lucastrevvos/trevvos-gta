# V2.20 — Tráfego autônomo inicial (#113)

Carros NPC estilizados circulam em corredores do OSM, independentes do
carro do jogador. A versão inicial valida trechos de uma mesma via,
preserva a ordem da polilinha, respeita o sentido explícito -1 quando
presente e divide lacunas, curvas fortes, obstáculos, desníveis e
bordas do recorte. Não inventa conexão entre vias. Usa a cobertura
viária e envelope circular conservador de 2,05 m, amostrados a cada
0,5 m. Vias estreitas ou sem superfície mapeada podem ficar excluídas.

Os carros aceleram até 6 m/s (21,6 km/h), freiam por distância à frente,
esperam por jogador, pedestres, veículos e obstáculos, e mantêm
colisão conservadora durante o movimento. A simulação sequencial
evita sobreposição; não implementa ultrapassagens ou prioridade
legal em cruzamentos. Carros também aparecem nos colisores do
jogador e na lista de evitação dos pedestres. Não há dano ou
atropelamento simulado.

Até quatro NPCs no modo equilibrado e dois no leve (alvos dependentes
da densidade e espaço livre). O HUD permite desligar ou ajustar a
densidade; minimapa exibe marcadores marrons. O primeiro veículo pode
surgir durante a inicialização; demais spawns e reciclagens naturais
ocorrem fora do campo de visão e afastados do jogador. Veículos
terminais aguardam em vez de teleportar na frente do jogador.
Desligar o recurso explicitamente remove os veículos imediatamente.
A densidade reduzida retira excedentes quando fora da câmera.

Não há contagem real de tráfego, malha de faixas, semáforos funcionais,
mudança de faixa ou rotas completas pela cidade. A próxima etapa
V2.21 tratará cruzamentos e semáforos. O carro do jogador mantém
circulação livre, suspensão e velocidade nominal de 80 km/h.

Validação: CI V2.19.1 aprovada (49862162800). Testes unitários de
corredores reais, lacunas e seguimento/frenagem escritos; smoke
Chromium valida população, deslocamento, minimapa e desligamento.
CI nova e homologação visual pendentes. Sem merge.
