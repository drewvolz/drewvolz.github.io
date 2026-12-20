// live-reload-server.mjs
// Simple WebSocket server for dev-only live reload
import { WebSocketServer } from 'ws';

const WS_PORT = 35729;
const wss = new WebSocketServer({ port: WS_PORT });

wss.on('connection', ws => {
  ws.on('error', console.error);
});

function broadcastReload() {
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send('reload');
    }
  }
}

export { broadcastReload, WS_PORT };
