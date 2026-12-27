import { loadEnv } from '../../config/env.js';
import { withDatabase } from '../database.js';
import { seedLargeEvent } from '../large-event/seed-large-event.js';

const BOOKING_COUNT = 200_000;

console.log(`Creating ${BOOKING_COUNT} paid bookings. This takes about a minute.`);
const result = await withDatabase(loadEnv().DATABASE_URL, (database) =>
  seedLargeEvent(database, BOOKING_COUNT),
);
console.log(`Large test event: ${result}`);
