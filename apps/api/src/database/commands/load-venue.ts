import { loadEnv } from '../../config/env.js';
import { withDatabase } from '../database.js';
import { loadVenue } from '../venue/load-venue.js';
import { readVenueFile } from '../venue/read-venue-file.js';

const filePath = process.argv[2];

if (!filePath) {
  throw new Error('Give the path of a venue file, for example: venues/dhaka-winter-concert.json');
}

const venue = await readVenueFile(filePath);
const result = await withDatabase(loadEnv().DATABASE_URL, (database) => loadVenue(database, venue));

console.log(`${venue.name}: ${result}`);
