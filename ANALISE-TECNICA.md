# Análise técnica — EL BRAWL ROYALE

## O que foi confirmado no index.html atual
- O cliente é um único HTML com CSS e JavaScript embutidos.
- O lobby já apresenta um personagem central único.
- A partida local cria 50 entidades; as entidades com índice diferente de zero são bots.
- O texto da tela de entrada descreve o jogador enfrentando bots.
- O modo de amigos usa WebRTC e troca manual de códigos; isso não equivale a matchmaking ou servidor dedicado.
- O seletor de modo atual alterna entre `br` e `duel`; o modo `net` só aparece condicionalmente quando existe uma conexão `net`.
- Não foi encontrada integração Socket.IO no cliente atual.
- Os botões do lobby incluem atalhos que exibem mensagens de “em breve”, indicando áreas de interface ainda não conectadas a funcionalidades.

## Riscos e limitações
1. A lógica de jogo, renderização, interface, armazenamento local e controles estão concentrados no mesmo arquivo, dificultando testes e manutenção.
2. Estado do jogador e progressão são guardados principalmente em `localStorage`; isso não é uma fonte confiável para resultados competitivos.
3. Bots locais não representam jogadores conectados pela internet.
4. WebRTC com sinalização manual não fornece fila global, salas persistentes nem autoridade sobre o estado da partida.
5. A escala de 50 jogadores exige otimização de tráfego, interpolação, controle de frequência de atualização e testes de carga.
6. Não é seguro aceitar do cliente valores de dano, vida, munição ou resultado final como verdade em modos ranqueados.

## Alterações nesta branch
Foi adicionado um servidor Node.js/Express/Socket.IO com:
- endpoint `GET /health`;
- filas e salas separadas por modo;
- limites configurados para Clássico (50), Ranqueada (50), CS Ranked (10), X1 (2) e Treinamento (10);
- atribuição inicial de equipes A/B no CS Ranked;
- eventos iniciais para entrar/sair de sala, pronto e atualização básica de posição.

## O que ainda NÃO está pronto
- O cliente HTML ainda não conecta ao novo servidor.
- O servidor ainda não simula combate, colisões, tiros, dano, habilidades, loot, zona, morte ou vitória.
- Ainda não há autenticação, contas, persistência, reconexão ou antitrapaça.
- A fila atualmente aguarda o preenchimento completo da sala; ainda precisa de política de início mínimo/tempo limite, especialmente para modos com muitos jogadores.
- Os modos Ranqueada e Treinamento têm apenas configuração inicial de sala; regras específicas precisam ser definidas.

## Próxima sequência recomendada
1. Integrar Socket.IO ao cliente sem remover os modos offline.
2. Criar uma camada de transporte online e um estado de partida separado do estado local.
3. Migrar gradualmente a simulação competitiva para o servidor.
4. Implementar reconexão e matchmaking com mínimo de jogadores e tempo limite.
5. Fazer testes reais com dois dispositivos e depois testes de carga antes de anunciar suporte a 50 jogadores.
