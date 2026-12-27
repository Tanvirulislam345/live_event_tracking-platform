import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.url(),
  DATABASE_POOL_SIZE: z.coerce.number().int().positive().default(10),
  REDIS_URL: z.url(),
  API_PORT: z.coerce.number().int().positive().default(4000),
  WEB_ORIGIN: z.url(),
  JWT_SECRET: z.string().min(32),
  PAYMENT_WEBHOOK_SECRET: z.string().min(32),
  // Where the fake gateway sends its webhooks.
  PAYMENT_WEBHOOK_URL: z.url().default('http://localhost:4000/webhooks/payment'),
  // The wait of the "late webhook" button. Appendix C asks for 9 minutes.
  LATE_WEBHOOK_SECONDS: z.coerce.number().int().positive().default(540),
  HOLDS_PER_MINUTE: z.coerce.number().int().positive().default(10),
});

export type Env = z.infer<typeof envSchema>;

/** Reads and checks the environment once, so a missing value stops the app at startup. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // A line like "API_PORT=" in .env gives an empty text. It counts as missing, so the default is used.
  const filled = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  const result = envSchema.safeParse(filled);

  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }

  return result.data;
}
