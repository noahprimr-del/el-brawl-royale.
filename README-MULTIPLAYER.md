# EL BRAWL ROYALE — servidor multiplayer

## Estado
Esta é a primeira fundação do backend. Ela oferece health check, conexão Socket.IO, filas por modo, criação de salas, equipes para CS 5v5 e retransmissão básica de posição.

**Ainda não é uma partida jogável integrada ao cliente.** O `index.html` atual continua usando bots e sua lógica local. Combate autoritativo, dano, disparos, inventário, zona segura, reconexão, contas, persistência e integração visual ainda precisam ser implementados.

## Modos e limites
- `classic`: 50 jogadores
- `ranked`: 50 jogadores (regras competitivas ainda pendentes)
- `cs_ranked`: 10 jogadores, equipes A/B de 5
- `x1`: 2 jogadores
- `training`: até 10 jogadores

## Executar localmente ou na hospedagem
Requer Node.js 20 ou superior.

```sh
npm install
npm start
```

O serviço escuta a porta definida em `PORT` (padrão 3000). O endpoint `/health` retorna o estado do servidor.

## Eventos Socket.IO iniciais
Cliente → servidor:
- `queue:join` com `{ mode, name }`
- `room:leave`
- `player:ready` com boolean
- `player:state` com `{ x, y, angle }`

Servidor → cliente:
- `server:hello`
- `room:joined`
- `room:state`
- `match:ready`
- `player:state`
- `server:error`

## Próximas etapas
1. Integrar o cliente com Socket.IO e substituir os bots por jogadores reais nas salas online.
2. Implementar simulação de combate no servidor (movimento validado, colisões, disparos, dano, morte e vitória).
3. Adicionar matchmaking com tempo limite e partidas iniciadas com capacidade mínima configurável.
4. Adicionar reconexão, autenticação, persistência e proteção contra trapaças.
5. Testar Android, PC e navegadores, incluindo latência e desconexões.

Não publique chaves, senhas ou tokens no repositório.
