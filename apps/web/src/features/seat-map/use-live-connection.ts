import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { profileQuery } from '@/features/auth/use-session';
import { API_URL } from '@/lib/api-client';
import type { SeatChange } from '@/lib/api-types';
import { applySeatChange } from './apply-seat-change';
import { seatMapQuery } from './seat-map-query';

const ANSWER_TIMEOUT_MS = 5_000;

/** The map can be trusted only while it is `live`. */
export type Connection = 'connecting' | 'live' | 'reconnecting';

/** Keeps the loaded seat map of an event correct (decision D6) and says whether it is. */
export function useLiveConnection(slug: string): Connection {
  const queryClient = useQueryClient();
  const [connection, setConnection] = useState<Connection>('connecting');

  useEffect(
    () => connectSeatMap(queryClient, slug, setConnection),
    // One connection per event, for as long as the page is open.
    [queryClient, slug],
  );

  return connection;
}

/** Opens the connection and returns the function that closes it. */
function connectSeatMap(
  queryClient: QueryClient,
  slug: string,
  onConnection: (connection: Connection) => void,
): () => void {
  const { queryKey } = seatMapQuery(slug);
  const socket = io(API_URL, { transports: ['websocket'], reconnectionDelayMax: 2_000 });
  // The highest version this browser has heard of.
  let newestVersion = 0;

  /** False without a map, for example after signing out. Then there is nothing to keep correct. */
  function isBehind(): boolean {
    const map = queryClient.getQueryData(queryKey);
    return map !== undefined && map.version < newestVersion;
  }

  /** Loads the whole map, and again if a newer message arrived while the answer was on its way. */
  async function loadMap(cancelRefetch: boolean) {
    do {
      await queryClient.refetchQueries({ queryKey }, { cancelRefetch, throwOnError: true });
    } while (isBehind());
  }

  /** Loads the map if this browser missed a message. */
  function catchUp(version: number) {
    newestVersion = Math.max(newestVersion, version);
    // A failed try is repeated by the next version check of the server.
    if (isBehind()) loadMap(false).catch(() => undefined);
  }

  async function watch() {
    const connectionId = socket.id;

    try {
      const answer = (await socket
        .timeout(ANSWER_TIMEOUT_MS)
        .emitWithAck('watch-seat-map', slug)) as { error: string | null };
      if (answer.error) throw new Error(answer.error);

      // First watch and then load, so no change can fall between the two.
      await loadMap(true);
      if (socket.id === connectionId) onConnection('live');
    } catch {
      // Start again with a new connection, unless there already is one.
      if (socket.id === connectionId) socket.disconnect();
    }
  }

  socket.on('connect', () => void watch());
  socket.on('disconnect', () => {
    onConnection('reconnecting');
    // Socket.IO connects again by itself only when the network failed.
    if (!socket.active) socket.connect();
  });
  socket.on('connect_error', () => {
    onConnection('reconnecting');
    // The server refused the cookie. Asking for the profile leads to the sign-in page.
    if (!socket.active) void queryClient.invalidateQueries({ queryKey: profileQuery.queryKey });
  });
  socket.on('seats-changed', (change: SeatChange) => {
    if (change.eventSlug !== slug) return;
    queryClient.setQueryData(queryKey, (map) =>
      map && change.version === map.version + 1 ? applySeatChange(map, change) : map,
    );
    catchUp(change.version);
  });
  socket.on('seat-map-version', (current: { eventSlug: string; version: number }) => {
    if (current.eventSlug === slug) catchUp(current.version);
  });

  // Socket.IO ignores this signal on localhost and would notice the lost network much later.
  const handleOffline = () => socket.disconnect();
  window.addEventListener('offline', handleOffline);

  return () => {
    window.removeEventListener('offline', handleOffline);
    socket.removeAllListeners();
    socket.disconnect();
  };
}
