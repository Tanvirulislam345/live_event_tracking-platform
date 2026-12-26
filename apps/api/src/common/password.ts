import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify<string, Buffer, number, Buffer>(scrypt);
const KEY_LENGTH = 64;

/** Returns "salt:key". The random salt gives equal passwords different hashes. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, KEY_LENGTH);

  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [salt = '', key = ''] = storedHash.split(':');
  const expectedKey = Buffer.from(key, 'hex');
  const actualKey = await scryptAsync(password, Buffer.from(salt, 'hex'), KEY_LENGTH);

  // Takes the same time for every wrong password, so timing reveals nothing.
  return expectedKey.length === KEY_LENGTH && timingSafeEqual(actualKey, expectedKey);
}
