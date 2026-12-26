import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { venueFileSchema, type VenueFile } from './venue-file.js';

export async function readVenueFile(filePath: string): Promise<VenueFile> {
  const content: unknown = JSON.parse(await readFile(filePath, 'utf8'));
  const result = venueFileSchema.safeParse(content);

  if (!result.success) {
    throw new Error(`${filePath} is not a valid venue file:\n${z.prettifyError(result.error)}`);
  }

  return result.data;
}
