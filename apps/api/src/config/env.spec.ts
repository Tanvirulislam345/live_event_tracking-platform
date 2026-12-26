import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';

const validEnv = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5433/ticketing',
  REDIS_URL: 'redis://localhost:6380',
  WEB_ORIGIN: 'http://localhost:3000',
};

describe('loadEnv', () => {
  it('converts the port to a number and applies its default', () => {
    expect(loadEnv({ ...validEnv, API_PORT: '5000' }).API_PORT).toBe(5000);
    expect(loadEnv(validEnv).API_PORT).toBe(4000);
  });

  it('names the variable that is missing', () => {
    expect(() => loadEnv({ ...validEnv, DATABASE_URL: undefined })).toThrow('DATABASE_URL');
  });
});
