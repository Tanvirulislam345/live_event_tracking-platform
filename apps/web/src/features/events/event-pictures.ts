import type { StaticImageData } from 'next/image';
import concert from '@/assets/concert.jpg';
import theatre from '@/assets/theatre.jpg';

/**
 * Events have no picture in the database, so the site brings its own.
 * Both are free photos from Unsplash, by joël Armand Amissa and Richard Heinen.
 */
const PICTURES: Partial<Record<string, StaticImageData>> = {
  'dhaka-winter-concert': concert,
  'chattogram-theatre-night': theatre,
};

/** A new event gets the concert until it has its own line above. */
export function getEventPicture(slug: string): StaticImageData {
  return PICTURES[slug] ?? concert;
}
