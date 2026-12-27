import Link from 'next/link';
import { buttonStyle } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import type { BookingDetails } from '@/lib/api-types';
import type { CheckoutState } from './checkout-state';

export type ClosedState = Exclude<CheckoutState, 'ready' | 'waiting' | 'failed'>;

const LOOKS = {
  good: { style: 'bg-accent text-white', icon: 'check' },
  waiting: { style: 'bg-brand text-ink', icon: 'clock' },
  bad: { style: 'bg-danger-soft text-danger', icon: 'alert' },
} satisfies Record<string, { style: string; icon: IconName }>;

interface Result {
  look: keyof typeof LOOKS;
  title: string;
  text: string;
  /** Null when the customer can only wait. */
  next: 'booking' | 'event' | null;
}

const RESULTS: Record<ClosedState, Result> = {
  confirmed: {
    look: 'good',
    title: 'Your booking is confirmed',
    text: 'The payment arrived and the seats are yours.',
    next: 'booking',
  },
  confirmedLate: {
    look: 'good',
    title: 'Your booking is confirmed',
    text: 'The payment came after your hold ended, but the seats were still free. They are yours at the same price.',
    next: 'booking',
  },
  expiredWaiting: {
    look: 'waiting',
    title: 'Your hold has ended',
    text: 'If you have paid, wait here for the result. You get the seats if they are still free. If not, the full payment is refunded. If you have not paid, choose your seats again.',
    next: 'event',
  },
  expired: {
    look: 'bad',
    title: 'Your hold has ended',
    text: 'The time to pay is over and the seats are free for everyone again. You have paid nothing. Choose your seats again to get a new hold.',
    next: 'event',
  },
  released: {
    look: 'bad',
    title: 'You gave the seats back',
    text: 'You have paid nothing. You can choose other seats at any time.',
    next: 'event',
  },
  refundDue: {
    look: 'bad',
    title: 'Your payment will be refunded',
    text: 'The payment came too late to confirm this booking. You get the full amount back.',
    next: 'event',
  },
  amountMismatch: {
    look: 'bad',
    title: 'Your payment needs a check',
    text: 'The amount does not match, so the booking is not confirmed. The organizer can see the problem. Please do not pay again. You find this page under My bookings.',
    next: null,
  },
  cancelled: {
    look: 'bad',
    title: 'This booking is cancelled',
    text: 'All its seats are back on sale. Your booking shows the refund.',
    next: 'booking',
  },
};

interface CheckoutResultProps {
  booking: BookingDetails;
  state: ClosedState;
}

/** Shown when the hold is over: what happened and what to do next. */
export function CheckoutResult({ booking, state }: CheckoutResultProps) {
  const { look, title, text, next } = RESULTS[state];
  const { style, icon } = LOOKS[look];
  const problems = booking.payments.flatMap(({ problem }) => problem ?? []);

  return (
    <section
      role="status"
      className="flex flex-col items-start gap-4 rounded-3xl bg-surface p-5 shadow-card sm:p-8"
    >
      <span className={`rounded-full p-3 ${style}`}>
        <Icon name={icon} className="size-7" />
      </span>
      <h2 className="text-lg font-semibold sm:text-xl">{title}</h2>
      <p>{text}</p>
      {problems.map((problem) => (
        <p key={problem} className="rounded-2xl bg-canvas px-4 py-3">
          {problem}
        </p>
      ))}
      {next === 'booking' && (
        <Link href={`/bookings/${booking.id}`} className={buttonStyle()}>
          See my booking
        </Link>
      )}
      {next === 'event' && (
        <Link
          href={`/events/${encodeURIComponent(booking.event.slug)}`}
          className={buttonStyle(state === 'expiredWaiting' ? 'secondary' : 'primary')}
        >
          Choose seats again
        </Link>
      )}
    </section>
  );
}
