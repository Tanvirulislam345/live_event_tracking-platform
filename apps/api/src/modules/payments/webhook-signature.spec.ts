import { describe, expect, it } from 'vitest';
import { isValidWebhook, signWebhook } from './webhook-signature.js';

/** The first example of Appendix C. */
const SECRET = 'whsec_fullstack_test';
const EXAMPLE = {
  timestamp: '1798700000',
  rawBody:
    '{"event_id":"evt_1001","type":"payment.succeeded","payment_ref":"PAY-1001","amount":7220}',
  signature: '80b3d49b457bfe360e0575fcdb493bc3e406db312494266eddb9018c71d6d7d4',
};

const secondsLater = (seconds: number) => new Date((1_798_700_000 + seconds) * 1000);

describe('webhook signature', () => {
  it('matches the example of Appendix C', () => {
    expect(signWebhook(SECRET, EXAMPLE.timestamp, EXAMPLE.rawBody)).toBe(EXAMPLE.signature);
    expect(isValidWebhook(SECRET, EXAMPLE, secondsLater(0))).toBe(true);
  });

  it('accepts a difference of exactly 5 minutes in both directions, but not more', () => {
    const isValidAfter = (seconds: number) =>
      isValidWebhook(SECRET, EXAMPLE, secondsLater(seconds));

    expect([-301, -300, 300, 301].map(isValidAfter)).toEqual([false, true, true, false]);
  });

  it.each([
    ['a changed body', { rawBody: EXAMPLE.rawBody.replace('7220', '7221') }],
    ['a changed timestamp', { timestamp: '1798700001' }],
    ['a changed signature', { signature: EXAMPLE.signature.replace('8', '9') }],
    ['a short signature', { signature: '80b3' }],
    ['no signature', { signature: '' }],
    ['no timestamp', { timestamp: '' }],
    ['a timestamp that is not a number', { timestamp: 'NaN' }],
  ])('refuses %s', (_, change) => {
    expect(isValidWebhook(SECRET, { ...EXAMPLE, ...change }, secondsLater(0))).toBe(false);
  });

  it('refuses a different secret', () => {
    expect(isValidWebhook('another-secret', EXAMPLE, secondsLater(0))).toBe(false);
  });
});
