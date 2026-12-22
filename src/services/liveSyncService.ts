/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Client-Side Local Multi-Tab Sync Service (Zero Server / Zero WebSocket)
 * Uses BroadcastChannel API when available for instant tab-to-tab updates
 * on static hosts like GitHub Pages with no backend errors.
 */

type ConnectionStateListener = (status: 'connected' | 'connecting' | 'disconnected') => void;
type MessageListener = (data: any) => void;

const CHANNEL_NAME = 'sbc_inspector_local_sync_v1';

class LiveSyncManager {
  private channel: BroadcastChannel | null = null;
  private statusListeners: Set<ConnectionStateListener> = new Set();
  private messageListeners: Set<MessageListener> = new Set();
  private currentStatus: 'connected' | 'connecting' | 'disconnected' = 'connected';

  constructor() {
    if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
      try {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (event) => {
          this.messageListeners.forEach((fn) => {
            try {
              fn(event.data);
            } catch {
              // ignore listener errors
            }
          });
        };
      } catch {
        this.channel = null;
      }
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
    if (this.channel) {
      try {
        this.channel.postMessage(data);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  public disconnect() {
    if (this.channel) {
      try {
        this.channel.close();
      } catch {
        // ignore
      }
      this.channel = null;
    }
    this.currentStatus = 'disconnected';
    this.statusListeners.forEach((fn) => {
      try {
        fn('disconnected');
      } catch {
        // ignore
      }
    });
  }
}

export const liveSyncService = new LiveSyncManager();
