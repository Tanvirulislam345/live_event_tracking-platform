import { loadEnv } from '../../config/env.js';
import { runMigrations, withDatabase } from '../database.js';

await withDatabase(loadEnv().DATABASE_URL, runMigrations);
console.log('Database schema is up to date');
