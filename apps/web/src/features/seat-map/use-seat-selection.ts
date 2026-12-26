import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import { ApiError, apiPost } from '@/lib/api-client';
import type { SeatMap, Violation } from '@/lib/api-types';

interface Choice {
  labels: string[];
  coupon: string | null;
}

interface Selection extends Choice {
  /** Stays the same until the choice changes, so pressing Hold again cannot hold twice. */
  idempotencyKey: string;
}

function createSelection(choice: Choice): Selection {
  return { ...choice, idempotencyKey: crypto.randomUUID() };
}

/** The seats this customer has chosen. A successful hold leads to the checkout. */
export function useSeatSelection(map: SeatMap) {
  const router = useRouter();
  const [selection, setSelection] = useState(() => createSelection({ labels: [], coupon: null }));
  const [lostSeats, setLostSeats] = useState<string[]>([]);

  const hold = useMutation({
    mutationFn: ({ labels, coupon, idempotencyKey }: Selection) =>
      apiPost<{ id: string }>(
        '/holds',
        { eventSlug: map.event.slug, seats: labels, coupon },
        { headers: { 'Idempotency-Key': idempotencyKey } },
      ),
    onSuccess: ({ id }) => router.push(`/checkout/${id}`),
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
    setSelection(({ labels, coupon }) =>
      createSelection({ labels: labels.filter((label) => !lost.includes(label)), coupon }),
    );
    setLostSeats((earlier) => [...new Set([...earlier, ...lost])]);
  }

  const { reset } = hold;
  // Stays the same function, so choosing one seat does not draw all the others again.
  const toggle = useCallback(
    (label: string) => {
      setSelection(({ labels, coupon }) =>
        createSelection({
          labels: labels.includes(label)
            ? labels.filter((other) => other !== label)
            : [...labels, label],
          coupon,
        }),
      );
      setLostSeats([]);
      reset();
    },
    [reset],
  );

  function changeCoupon(coupon: string | null) {
    setSelection(({ labels }) => createSelection({ labels, coupon }));
    reset();
  }

  const freeSeats = useMemo(() => new Set(findFreeSeats(map)), [map]);
  // Without an answer from the server, the seats may be held by this customer.
  const isAnswerMissing = hold.isError && !(hold.error instanceof ApiError);

  // Stays true after a success, until the checkout has opened.
  const isHolding = hold.isPending || hold.isSuccess;

  if (!isHolding && !isAnswerMissing) {
    // A new map arrived. React repeats this render at once with the smaller selection.
    removeLostSeats(selection.labels.filter((label) => !freeSeats.has(label)));
  }

  return {
    selected: selection.labels,
    coupon: selection.coupon,
    changeCoupon,
    lostSeats,
    violations: getViolations(hold.error).filter(({ rule }) => rule !== 'SEAT_TAKEN'),
    toggle,
    hold: () => hold.mutate(selection),
    isHolding,
    holdError: hold.error,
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
