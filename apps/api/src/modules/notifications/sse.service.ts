import { Response } from 'express';

export interface SseClient {
  id: string;
  userId: string;
  organizationId: string;
  workspaceId?: string;
  res: Response;
  connectedAt: Date;
}

export class SseService {
  // Map of userId -> Set of active SseClients
  private clients = new Map<string, Set<SseClient>>();
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private readonly MAX_CONNECTIONS_PER_USER = 5;

  constructor() {
    this.startHeartbeat();
  }

  private startHeartbeat() {
    // Send comment line heartbeat every 30 seconds to keep connection alive
    this.heartbeatInterval = setInterval(() => {
      this.clients.forEach((clientSet) => {
        clientSet.forEach((client) => {
          try {
            client.res.write(': heartbeat\n\n');
          } catch {
            this.removeClient(client);
          }
        });
      });
    }, 30000);

    // Unref so it doesn't block process exit
    if (this.heartbeatInterval.unref) {
      this.heartbeatInterval.unref();
    }
  }

  public addClient(
    clientId: string,
    userId: string,
    organizationId: string,
    res: Response,
    workspaceId?: string
  ): SseClient {
    let userClients = this.clients.get(userId);
    if (!userClients) {
      userClients = new Set();
      this.clients.set(userId, userClients);
    }

    // Limit connections per user to prevent exhaustion
    if (userClients.size >= this.MAX_CONNECTIONS_PER_USER) {
      // Close oldest connection
      const oldest = userClients.values().next().value;
      if (oldest) {
        this.removeClient(oldest);
      }
    }

    const client: SseClient = {
      id: clientId,
      userId,
      organizationId,
      workspaceId,
      res,
      connectedAt: new Date(),
    };

    userClients.add(client);
    return client;
  }

  public removeClient(client: SseClient): void {
    const userClients = this.clients.get(client.userId);
    if (userClients) {
      userClients.delete(client);
      if (userClients.size === 0) {
        this.clients.delete(client.userId);
      }
    }
    try {
      client.res.end();
    } catch {
      // Ignore
    }
  }

  /**
   * Send an SSE event to a specific user (all their active browser tabs/connections).
   */
  public sendToUser(
    userId: string,
    event: string,
    data: unknown,
    organizationId?: string
  ): boolean {
    const userClients = this.clients.get(userId);
    if (!userClients || userClients.size === 0) return false;

    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    let sent = false;

    userClients.forEach((client) => {
      // Organization isolation: only deliver if client's active org matches
      if (!organizationId || client.organizationId === organizationId) {
        try {
          client.res.write(payload);
          sent = true;
        } catch {
          this.removeClient(client);
        }
      }
    });

    return sent;
  }

  /**
   * Broadcast an SSE event to all connected users within an organization.
   */
  public broadcastToOrg(organizationId: string, event: string, data: unknown): void {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

    this.clients.forEach((clientSet) => {
      clientSet.forEach((client) => {
        if (client.organizationId === organizationId) {
          try {
            client.res.write(payload);
          } catch {
            this.removeClient(client);
          }
        }
      });
    });
  }

  public getConnectedCount(): number {
    let count = 0;
    this.clients.forEach((set) => { count += set.size; });
    return count;
  }

  public stop(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    this.clients.forEach((clientSet) => {
      clientSet.forEach((c) => this.removeClient(c));
    });
    this.clients.clear();
  }
}

export const sseService = new SseService();
