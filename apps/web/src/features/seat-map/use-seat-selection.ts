import { useMutation } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { ApiError, apiPost } from '@/lib/api-client';
import type { Hold, SeatMap, Violation } from '@/lib/api-types';

interface Selection {
  labels: string[];
  /** Stays the same until the selection changes, so pressing Hold again cannot hold twice. */
  idempotencyKey: string;
}

function createSelection(labels: string[]): Selection {
  return { labels, idempotencyKey: crypto.randomUUID() };
}

/** The seats this customer has chosen and what happened to them. */
export function useSeatSelection(map: SeatMap) {
  const [selection, setSelection] = useState(() => createSelection([]));
  const [lostSeats, setLostSeats] = useState<string[]>([]);

  const hold = useMutation({
    mutationFn: ({ labels, idempotencyKey }: Selection) =>
      apiPost<Hold>(
        '/holds',
        { eventSlug: map.event.slug, seats: labels },
        { headers: { 'Idempotency-Key': idempotencyKey } },
      ),
    onSuccess: () => {
      setSelection(createSelection([]));
      setLostSeats([]);
    },
    onError: (error) => {
      removeLostSeats(
        getViolations(error)
          .filter(({ rule }) => rule === 'SEAT_TAKEN')
          .flatMap(({ seats }) => seats),
      );
    },
  });

  /** Drops only these seats and keeps the rest of the selection. */
  function removeLostSeats(lost: string[]) {
    if (lost.length === 0) return;
    setSelection(({ labels }) => createSelection(labels.filter((label) => !lost.includes(label))));
    setLostSeats((earlier) => [...new Set([...earlier, ...lost])]);
  }

  const { reset } = hold;
  // Stays the same function, so choosing one seat does not draw all the others again.
  const toggle = useCallback(
    (label: string) => {
      setSelection(({ labels }) =>
        createSelection(
          labels.includes(label) ? labels.filter((other) => other !== label) : [...labels, label],
        ),
      );
      setLostSeats([]);
      reset();
    },
    [reset],
  );

  const freeSeats = useMemo(() => new Set(findFreeSeats(map)), [map]);
  // Without an answer from the server, the seats may be held by this customer.
  const isAnswerMissing = hold.isError && !(hold.error instanceof ApiError);

  if (!hold.isPending && !isAnswerMissing) {
    // A new map arrived. React repeats this render at once with the smaller selection.
    removeLostSeats(selection.labels.filter((label) => !freeSeats.has(label)));
  }

  return {
    selected: selection.labels,
    lostSeats,
    violations: getViolations(hold.error).filter(({ rule }) => rule !== 'SEAT_TAKEN'),
    toggle,
    hold: () => hold.mutate(selection),
    isHolding: hold.isPending,
    holdError: hold.error,
    heldBooking: hold.data,
    chooseMore: hold.reset,
  };
}

export type SeatSelection = ReturnType<typeof useSeatSelection>;

function findFreeSeats({ sections }: SeatMap): string[] {
  return sections
    .flatMap(({ rows }) => rows.flatMap(({ seats }) => seats))
    .filter(({ state }) => state === 'free')
    .map(({ label }) => label);
}

/** The broken rules, when that is why the server refused the hold. */
function getViolations(error: unknown): Violation[] {
  if (!(error instanceof ApiError)) return [];
  return (error.body as { violations?: Violation[] } | null)?.violations ?? [];
}
