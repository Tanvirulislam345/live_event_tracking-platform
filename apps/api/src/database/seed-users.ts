import { hashPassword } from '../common/password.js';
import type { Database } from './database.js';
import { users } from './schema/index.js';

/** The second customer makes it easy to try two browsers and "not your booking". */
const TEST_USERS = [
  { email: 'customer@example.com', name: 'Test Customer', role: 'customer' },
  { email: 'customer2@example.com', name: 'Second Customer', role: 'customer' },
  { email: 'organizer@example.com', name: 'Test Organizer', role: 'organizer' },
] as const;

/** Creates the test accounts, or gives existing ones the current password. */
export async function seedUsers(database: Database, password: string): Promise<string[]> {
  const passwordHash = await hashPassword(password);

  await database
    .insert(users)
    .values(TEST_USERS.map((user) => ({ ...user, passwordHash })))
    .onConflictDoUpdate({ target: users.email, set: { passwordHash } });

  return TEST_USERS.map(({ email }) => email);
}
