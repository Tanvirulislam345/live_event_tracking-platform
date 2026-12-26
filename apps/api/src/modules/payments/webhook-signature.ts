import { createHmac, timingSafeEqual } from 'node:crypto';

const MAX_AGE_MS = 5 * 60 * 1000;

export interface SignedRequest {
  /** Unix seconds, exactly as written in the X-Timestamp header. */
  timestamp: string;
  signature: string;
  rawBody: Buffer | string;
}

/** Hex HMAC-SHA256 of "{timestamp}.{raw body}". */
export function signWebhook(secret: string, timestamp: string, rawBody: Buffer | string): string {
  return createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest('hex');
}

/** True when the signature is right and the timestamp is at most 5 minutes from the server time. */
export function isValidWebhook(secret: string, request: SignedRequest, now: Date): boolean {
  const { timestamp, signature, rawBody } = request;
  if (!/^\d{1,12}$/.test(timestamp)) return false;
  if (Math.abs(now.getTime() - Number(timestamp) * 1000) > MAX_AGE_MS) return false;

  const expected = Buffer.from(signWebhook(secret, timestamp, rawBody));
  const received = Buffer.from(signature);

  // A normal comparison stops at the first wrong character, and that time could reveal the signature.
  return expected.length === received.length && timingSafeEqual(expected, received);
}
