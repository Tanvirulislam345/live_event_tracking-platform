import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { profileQuery } from '@/features/auth/use-session';
import { API_URL, apiFetch } from '@/lib/api-client';
import type { SeatChange, SeatMap } from '@/lib/api-types';
import { applySeatChange } from './apply-seat-change';

const ANSWER_TIMEOUT_MS = 5_000;

/** The map can be trusted only while it is `live`. */
export type Connection = 'connecting' | 'live' | 'reconnecting';

/** The seat map of an event. Decision D6 explains how it stays correct. */
export function useLiveSeatMap(slug: string) {
  const queryClient = useQueryClient();
  const [connection, setConnection] = useState<Connection>('connecting');
  // Changing it opens a new connection, which also loads the map.
  const [attempt, setAttempt] = useState(0);
  // The highest version this browser has heard of.
  const newestVersion = useRef(0);

  const query = useQuery({
    queryKey: ['seat-map', slug],
    queryFn: async () => {
      let map: SeatMap;
      do {
        map = await apiFetch<SeatMap>(`/events/${encodeURIComponent(slug)}/seat-map`);
        // A newer message arrived while this answer was on its way, so it is already old.
      } while (map.version < newestVersion.current);
      return map;
    },
    // The socket decides when to load again.
    staleTime: Infinity,
    refetchOnReconnect: false,
  });

  useEffect(() => {
    const queryKey = ['seat-map', slug];
    const socket = io(API_URL, { transports: ['websocket'], reconnectionDelayMax: 2_000 });

    /** Loads the whole map again if this browser missed something. */
    function catchUp(version: number) {
      newestVersion.current = Math.max(newestVersion.current, version);
      const map = queryClient.getQueryData<SeatMap>(queryKey);
      // The first load is still running or failed. In both cases it shows its own result.
      if (!map || map.version >= version) return;
      void queryClient.refetchQueries({ queryKey }, { cancelRefetch: false });
    }

    async function watch() {
      const connectionId = socket.id;

      try {
        const answer = (await socket
          .timeout(ANSWER_TIMEOUT_MS)
          .emitWithAck('watch-seat-map', slug)) as { error: string | null };
        // The query of the map gets the same refusal and shows it.
        if (answer.error) return;

        // First watch and then load, so no change can fall between the two.
        await queryClient.refetchQueries({ queryKey }, { throwOnError: true });
        if (socket.id === connectionId) setConnection('live');
      } catch {
        // Without any map, the page shows the error and a button to try again.
        const hasMap = queryClient.getQueryData(queryKey) !== undefined;
        // Start again with a new connection, unless there already is one.
        if (hasMap && socket.id === connectionId) socket.disconnect();
      }
    }

    socket.on('connect', () => void watch());
    socket.on('disconnect', () => {
      setConnection('reconnecting');
      // Socket.IO connects again by itself only when the network failed.
      if (!socket.active) socket.connect();
    });
    socket.on('connect_error', () => {
      setConnection('reconnecting');
      // The server refused the cookie. Asking for the profile leads to the sign-in page.
      if (!socket.active) void queryClient.invalidateQueries({ queryKey: profileQuery.queryKey });
    });
    socket.on('seats-changed', (change: SeatChange) => {
      if (change.eventSlug !== slug) return;
      queryClient.setQueryData<SeatMap>(queryKey, (map) =>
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
  }, [queryClient, slug, attempt]);

  function retry() {
    void query.refetch();
    setAttempt(attempt + 1);
  }

  return { map: query.data, error: query.error, connection, retry };
}
