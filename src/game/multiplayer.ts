import type { ClientWsMessage, ServerWsMessage } from './types';

export type SocketStatus = 'disconnected' | 'connecting' | 'connected';

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private onMessage: (msg: ServerWsMessage) => void;
  private onStatus: (status: SocketStatus) => void;
  private queue: ClientWsMessage[] = [];
  private pingTimer: number | null = null;

  constructor(onMessage: (msg: ServerWsMessage) => void, onStatus: (status: SocketStatus) => void) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
  }

  public connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      return new Promise((resolve) => {
        const prevOpen = this.ws!.onopen;
        this.ws!.onopen = (ev) => {
          if (typeof prevOpen === 'function') prevOpen.call(this.ws!, ev);
          resolve();
        };
      });
    }

    this.onStatus('connecting');
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.onStatus('connected');
        while (this.queue.length > 0) {
          const item = this.queue.shift()!;
          ws.send(JSON.stringify(item));
        }
        if (this.pingTimer) window.clearInterval(this.pingTimer);
        this.pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 20000);
        resolve();
      };

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as ServerWsMessage;
          if (parsed && parsed.type !== 'pong') {
            this.onMessage(parsed);
          }
        } catch {
          // Ignore malformed packet
        }
      };

      ws.onerror = () => {
        this.onStatus('disconnected');
        reject(new Error('Could not connect to the multiplayer server.'));
      };

      ws.onclose = () => {
        if (this.pingTimer) {
          window.clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        this.onStatus('disconnected');
        this.ws = null;
      };
    });
  }

  public send(msg: ClientWsMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (msg.type === 'room:create' || msg.type === 'room:join') {
      this.queue.push(msg);
      this.connect().catch(() => {});
    }
  }

  public disconnect() {
    if (this.pingTimer) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    this.queue = [];
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.onStatus('disconnected');
  }
}
