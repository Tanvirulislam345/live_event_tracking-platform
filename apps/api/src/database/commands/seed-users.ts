import { z } from 'zod';
import { loadEnv } from '../../config/env.js';
import { withDatabase } from '../database.js';
import { seedUsers } from '../seed-users.js';

// Only this command needs the password, so it is not part of the shared settings.
const password = z
  .string('Set SEED_USER_PASSWORD in .env')
  .min(8, 'SEED_USER_PASSWORD needs at least 8 characters')
  .parse(process.env.SEED_USER_PASSWORD);

const emails = await withDatabase(loadEnv().DATABASE_URL, (database) =>
  seedUsers(database, password),
);

console.log(`Test accounts ready: ${emails.join(', ')}`);
