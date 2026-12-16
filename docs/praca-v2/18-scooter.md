# V2.17 — Patinete elétrico experimental (#87)

- Dois veículos independentes: bicicleta V2.16 e patinete original
  procedural em escala métrica. Estacionamento inicial fictício próximo
  do spawn; nenhuma alegação de estação real. Sem persistência.
- E escolhe o veículo mais próximo quando a pé, ou solicita desmontagem
  do veículo atual. Botões permitem escolha explícita. W acelera, S
  freia, A/D dirige, Shift+S fornece ré assistida de baixa velocidade.
- Perfil do patinete: velocidade nominal 5,5 m/s (19,8 km/h), aceleração
  2,4 m/s², frenagem 5 m/s², raio de segurança 0,75 m, roda 0,125 m,
  limite de desnível de 7,5 cm e inclinação 20°. Motor de duas rodas
  compartilhado com bicicleta, parâmetros originais preservados.
- Pose em pé experimental usando solver do avatar; rodas e guidão
  animados. Minimap mantém o marcador de cada veículo estacionado,
  HUD indica modo e velocidade. Colisão do veículo parado é conservadora.
- Corrige regressão V2.15 no seletor de inspeção de prédios comerciais
  nas branches anteriores. Lint/typecheck/unit/build da V2.16 haviam
  passado no run 49844060170, antes da nova correção; smoke pendente
  naquela consulta. Testes de integração e navegador da V2.17 escritos,
  mas CI final e playtest humano ainda não confirmados.
- Sem aluguel, regras de trânsito, expansão, NPCs, carros ou merge.
  Próxima etapa: V2.18 pedestres, após validação.
