import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';

const validEnv = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5433/ticketing',
  REDIS_URL: 'redis://localhost:6380',
  WEB_ORIGIN: 'http://localhost:3000',
  JWT_SECRET: 'a-test-secret-with-at-least-32-characters',
  PAYMENT_WEBHOOK_SECRET: 'another-test-secret-with-32-characters',
};

describe('loadEnv', () => {
  it('converts the port to a number and applies its default', () => {
    expect(loadEnv({ ...validEnv, API_PORT: '5000' }).API_PORT).toBe(5000);
    expect(loadEnv(validEnv).API_PORT).toBe(4000);
  });

  it('rejects a short sign-in secret', () => {
    expect(() => loadEnv({ ...validEnv, JWT_SECRET: 'short' })).toThrow('JWT_SECRET');
  });

  it('names the variable that is missing', () => {
    expect(() => loadEnv({ ...validEnv, DATABASE_URL: undefined })).toThrow('DATABASE_URL');
  });

  it('treats an empty value like a missing one', () => {
    expect(loadEnv({ ...validEnv, HOLDS_PER_MINUTE: '' }).HOLDS_PER_MINUTE).toBe(10);
    expect(() => loadEnv({ ...validEnv, JWT_SECRET: '' })).toThrow('JWT_SECRET');
  });
});
