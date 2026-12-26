import { io } from 'socket.io-client';
import type { SeatChange } from '../../src/modules/seat-map/record-seat-change.js';
import type { WatchResult } from '../../src/modules/seat-map/seat-map.gateway.js';
import type { SeatMap } from '../../src/modules/seat-map/seat-map.service.js';
import type { SeatState } from '../../src/modules/seat-map/seat-state.js';
import { EVENT, type Customer } from './hold-helpers.js';
import type { TestApp } from './test-app.js';

export async function readSeatMap(api: TestApp, user: Customer, slug = EVENT) {
  const response = await api.request(`/events/${slug}/seat-map`, { headers: user });
  return { status: response.status, map: (await response.json()) as SeatMap };
}

export function getStates(map: SeatMap): Record<string, SeatState> {
  const seats = map.sections.flatMap(({ rows }) => rows.flatMap((row) => row.seats));
  return Object.fromEntries(seats.map(({ label, state }) => [label, state]));
}

/** Opens a real WebSocket. It connects only when the test calls `connect()`. */
export function createSocket(api: TestApp, headers: Partial<Customer>) {
  return io(api.url, {
    transports: ['websocket'],
    extraHeaders: headers,
    autoConnect: false,
    forceNew: true,
    reconnection: false,
  });
}

type TestSocket = ReturnType<typeof createSocket>;

export async function connect(socket: TestSocket): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', reject);
    socket.connect();
  });
}

export async function watch(socket: TestSocket, slug: unknown = EVENT): Promise<WatchResult> {
  return (await socket.timeout(2_000).emitWithAck('watch-seat-map', slug)) as WatchResult;
}

/** A seat map that follows the rules of decision D6, like the browser will. */
export async function openSeatMap(api: TestApp, user: Customer) {
  const socket = createSocket(api, user);
  const messages: SeatChange[] = [];
  let states: Record<string, SeatState> = {};
  let version = -1;
  let loads = 0;

  async function load() {
    loads++;
    const { map } = await readSeatMap(api, user);
    // A slow answer must not replace a newer map.
    if (map.version < version) return;
    version = map.version;
    states = getStates(map);
  }

  socket.on('seats-changed', (change: SeatChange) => {
    messages.push(change);
    if (change.version <= version) return;
    if (change.version > version + 1) return void load();
    version = change.version;
    for (const { label, state } of change.seats) states[label] = state;
  });
  socket.on('seat-map-version', (current: { version: number }) => {
    if (current.version > version) void load();
  });

  async function goOnline() {
    await connect(socket);
    await watch(socket);
    await load();
  }
  await goOnline();

  return {
    messages,
    goOnline,
    goOffline: () => socket.disconnect(),
    getState: (label: string) => states[label],
    getStates: () => states,
    getVersion: () => version,
    countLoads: () => loads,
  };
}

export type OpenSeatMap = Awaited<ReturnType<typeof openSeatMap>>;
