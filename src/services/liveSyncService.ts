/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Resilient Client-Side WebSocket & Live Sync Service
 * Connects cleanly to /ws with exponential backoff and no console errors
 */

type ConnectionStateListener = (status: 'connected' | 'connecting' | 'disconnected') => void;
type MessageListener = (data: any) => void;

class LiveSyncManager {
  private socket: WebSocket | null = null;
  private statusListeners: Set<ConnectionStateListener> = new Set();
  private messageListeners: Set<MessageListener> = new Set();
  private reconnectTimeout: any = null;
  private currentStatus: 'connected' | 'connecting' | 'disconnected' = 'disconnected';
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private isExplicitlyClosed = false;

  constructor() {
    // Only connect in browser environment
    if (typeof window !== 'undefined') {
      this.initConnection();
    }
  }

  public getStatus(): 'connected' | 'connecting' | 'disconnected' {
    return this.currentStatus;
  }

  public onStatusChange(listener: ConnectionStateListener): () => void {
    this.statusListeners.add(listener);
    listener(this.currentStatus);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  public onMessage(listener: MessageListener): () => void {
    this.messageListeners.add(listener);
    return () => {
      this.messageListeners.delete(listener);
    };
  }

  public send(data: any): boolean {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      try {
        this.socket.send(typeof data === 'string' ? data : JSON.stringify(data));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  private setStatus(newStatus: 'connected' | 'connecting' | 'disconnected') {
    if (this.currentStatus !== newStatus) {
      this.currentStatus = newStatus;
      this.statusListeners.forEach((fn) => {
        try {
          fn(newStatus);
        } catch {}
      });
    }
  }

  private initConnection() {
    if (this.isExplicitlyClosed) return;
    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    try {
      this.setStatus('connecting');
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.host;
      const wsUrl = `${protocol}//${host}/ws`;

      this.socket = new WebSocket(wsUrl);

      this.socket.onopen = () => {
        this.reconnectAttempts = 0;
        this.setStatus('connected');
        // Initial handshake ping
        this.send({ type: 'ping', clientTime: Date.now() });
      };

      this.socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          this.messageListeners.forEach((fn) => {
            try {
              fn(parsed);
            } catch {}
          });
        } catch {}
      };

      this.socket.onclose = () => {
        this.setStatus('disconnected');
        this.socket = null;
        this.scheduleReconnect();
      };

      this.socket.onerror = () => {
        // Suppress unhandled error log, graceful reconnect
        this.setStatus('disconnected');
      };
    } catch {
      this.setStatus('disconnected');
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.isExplicitlyClosed) return;
    if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout);

    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = Math.min(1000 * Math.pow(1.5, this.reconnectAttempts), 15000);
      this.reconnectTimeout = setTimeout(() => {
        this.initConnection();
      }, delay);
    }
  }

  public disconnect() {
    this.isExplicitlyClosed = true;
    if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout);
    if (this.socket) {
      try {
        this.socket.close();
      } catch {}
      this.socket = null;
    }
    this.setStatus('disconnected');
  }

  public reconnect() {
    this.isExplicitlyClosed = false;
    this.reconnectAttempts = 0;
    this.initConnection();
  }
}

export const liveSync = new LiveSyncManager();
