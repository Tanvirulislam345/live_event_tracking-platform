import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { GenericContainer } from 'testcontainers';

/**
 * Starts the built API and worker for the browser tests, with their own PostgreSQL and Redis.
 * Playwright runs it with plain Node and stops it at the end. Nothing here touches your data.
 */
const API_FOLDER = path.join(import.meta.dirname, '../..');
const DAYS_UNTIL_EVENT = 30;

const [postgres, redis] = await Promise.all([
  new PostgreSqlContainer('postgres:18-alpine').start(),
  new GenericContainer('redis:8-alpine').withExposedPorts(6379).start(),
]);

const env = {
  PATH: process.env.PATH,
  DATABASE_URL: postgres.getConnectionUri(),
  REDIS_URL: `redis://${redis.getHost()}:${redis.getMappedPort(6379)}`,
  API_PORT: process.env.API_PORT,
  WEB_ORIGIN: process.env.WEB_ORIGIN,
  SEED_USER_PASSWORD: process.env.SEED_USER_PASSWORD,
  JWT_SECRET: 'a-test-secret-with-at-least-32-characters',
  PAYMENT_WEBHOOK_SECRET: 'another-test-secret-with-32-characters',
  PAYMENT_WEBHOOK_URL: `http://localhost:${process.env.API_PORT}/webhooks/payment`,
  HOLDS_PER_MINUTE: '1000',
  // Longer than the 1-minute hold of the theatre, so a payment can arrive too late.
  LATE_WEBHOOK_SECONDS: '65',
};
const options = { cwd: API_FOLDER, env, stdio: 'inherit' } as const;

function runCommand(name: string, ...args: string[]) {
  execFileSync('node', [`dist/database/commands/${name}.js`, ...args], options);
}

/** Loads a venue that starts in the future, so the tests also work after the dates in its file. */
async function loadVenue(name: string, change: object = {}) {
  const source = await readFile(path.join(API_FOLDER, `venues/${name}.json`), 'utf8');
  const startsAt = new Date(Date.now() + DAYS_UNTIL_EVENT * 24 * 60 * 60 * 1000).toISOString();
  const file = path.join(await mkdtemp(path.join(tmpdir(), 'e2e-venue-')), 'venue.json');

  await writeFile(file, JSON.stringify({ ...(JSON.parse(source) as object), startsAt, ...change }));
  runCommand('load-venue', file);
  await rm(path.dirname(file), { recursive: true });
}

runCommand('migrate');
await loadVenue('dhaka-winter-concert');
await loadVenue('chattogram-theatre-night', {
  limits: { maxSeatsPerBooking: 4, holdMinutes: 1 },
});
runCommand('seed-users');

const servers = ['dist/main.js', 'dist/worker.js'].map((file) => spawn('node', [file], options));

process.on('SIGTERM', () => {
  servers.forEach((server) => server.kill());
  void Promise.all([postgres.stop(), redis.stop()]).then(() => process.exit());
});
