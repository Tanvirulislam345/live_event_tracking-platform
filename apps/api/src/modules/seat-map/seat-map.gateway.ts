import { Inject, Logger, NotFoundException, type BeforeApplicationShutdown } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayConnection,
  type OnGatewayInit,
} from '@nestjs/websockets';
import type { Redis } from 'ioredis';
import type { DefaultEventsMap, Server, Socket } from 'socket.io';
import { repeat } from '../../common/repeat.js';
import type { Database } from '../../database/database.js';
import { DATABASE } from '../../database/database.module.js';
import { REDIS } from '../../redis/redis.module.js';
import { SessionService, type Session } from '../auth/session.service.js';
import type { SeatChange } from './record-seat-change.js';
import { getSeatChannel } from './seat-map.publisher.js';
import { readVersions } from './seat-map.repository.js';
import { SeatMapService } from './seat-map.service.js';

const VERSION_CHECK_MS = 5_000;
const ROOM_PREFIX = 'event:';

/** What the server sends to a browser. */
export interface SeatMapEvents {
  'seats-changed': (change: SeatChange) => void;
  'seat-map-version': (current: { eventSlug: string; version: number }) => void;
}

export interface WatchResult {
  /** Why the user may not watch this event, or null when it worked. */
  error: string | null;
}

type SeatMapServer = Server<DefaultEventsMap, SeatMapEvents, DefaultEventsMap, Session>;
type SeatMapSocket = Socket<DefaultEventsMap, SeatMapEvents, DefaultEventsMap, Session>;

/**
 * Sends seat changes to the browsers connected to this API server. It only reads: seats are held
 * and sold through REST. Without long polling, a browser may reconnect to any API server.
 */
@WebSocketGateway({
  transports: ['websocket'],
  serveClient: false,
  // Both sides notice within 10 seconds that a connection is dead. The default is 45.
  pingInterval: 5_000,
  pingTimeout: 5_000,
})
export class SeatMapGateway
  implements OnGatewayInit, OnGatewayConnection, BeforeApplicationShutdown
{
  @WebSocketServer()
  private readonly server!: SeatMapServer;

  private readonly logger = new Logger(SeatMapGateway.name);
  private subscriber?: Redis;
  private stopVersionCheck?: () => Promise<void>;

  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(DATABASE) private readonly database: Database,
    private readonly sessions: SessionService,
    private readonly seatMaps: SeatMapService,
  ) {}

  afterInit(server: SeatMapServer): void {
    // Runs once per connection, before the browser can send anything.
    server.use((socket, next) => {
      void this.sessions.readSession(socket.handshake.headers.cookie).then((session) => {
        if (!session) return next(new Error('Please sign in'));
        socket.data = session;
        next();
      });
    });

    this.listenForChanges();
    this.stopVersionCheck = repeat(() => this.sendVersions(), VERSION_CHECK_MS, this.logger);
  }

  /** REST checks the cookie on every request. An open connection must end together with it. */
  handleConnection(socket: SeatMapSocket): void {
    // The real time and not our Clock, because the token is also checked against the real time.
    const msLeft = socket.data.expiresAt.getTime() - Date.now();
    const timer = setTimeout(() => socket.disconnect(true), msLeft);
    socket.once('disconnect', () => clearTimeout(timer));
  }

  /**
   * A browser asks to follow one event. It loads the seat map after this answer and not before,
   * so no change can fall between the two.
   */
  @SubscribeMessage('watch-seat-map')
  async watch(
    @ConnectedSocket() socket: SeatMapSocket,
    @MessageBody() slug: unknown,
  ): Promise<WatchResult> {
    try {
      await this.seatMaps.checkAccess(socket.data.user, String(slug));

      // One map at a time, so a browser that opens another event leaves the first one.
      for (const room of socket.rooms) {
        if (room.startsWith(ROOM_PREFIX)) await socket.leave(room);
      }
      await socket.join(ROOM_PREFIX + String(slug));

      return { error: null };
    } catch (error) {
      if (error instanceof NotFoundException) return { error: error.message };
      this.logger.error(`Watching failed: ${String(error)}`);
      return { error: 'Something went wrong. Please try again.' };
    }
  }

  /** Redis needs a separate connection for listening. */
  private listenForChanges(): void {
    // Waits for Redis as long as it takes. After a lost connection it subscribes again by itself.
    this.subscriber = this.redis.duplicate({
      maxRetriesPerRequest: null,
      commandTimeout: undefined,
    });
    this.subscriber.on('error', (error) => this.logger.error(`Redis: ${error.message}`));
    this.subscriber.on('message', (_channel, message) => {
      const change = JSON.parse(message) as SeatChange;
      this.server.to(ROOM_PREFIX + change.eventSlug).emit('seats-changed', change);
    });
    this.subscriber
      .subscribe(getSeatChannel(this.redis))
      .catch((error) => this.logger.error(`Not listening for seat changes: ${String(error)}`));
  }

  /** Decision D6: shows a browser that it missed the last message, when no later one would. */
  private async sendVersions(): Promise<void> {
    const slugs = [...this.server.sockets.adapter.rooms.keys()]
      .filter((room) => room.startsWith(ROOM_PREFIX))
      .map((room) => room.slice(ROOM_PREFIX.length));
    if (slugs.length === 0) return;

    for (const current of await readVersions(this.database, slugs)) {
      this.server.to(ROOM_PREFIX + current.eventSlug).emit('seat-map-version', current);
    }
  }

  async beforeApplicationShutdown() {
    this.subscriber?.disconnect();
    await this.stopVersionCheck?.();
  }
}
