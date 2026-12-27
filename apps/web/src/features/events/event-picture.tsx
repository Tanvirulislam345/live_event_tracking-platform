import Image from 'next/image';
import { getEventPicture } from './event-pictures';

interface EventPictureProps {
  slug: string;
  /** How wide the picture is on the screen, so the browser loads a file that fits. */
  sizes: string;
}

/**
 * Fills its parent. Decoration under a dark layer, which keeps white text readable on the picture.
 * It zooms when the pointer is over a parent with the class `group`.
 */
export function EventPicture({ slug, sizes }: EventPictureProps) {
  return (
    <>
      <Image
        src={getEventPicture(slug)}
        alt=""
        fill
        placeholder="blur"
        sizes={sizes}
        className="object-cover transition-transform duration-700 group-hover:scale-110"
      />
      <div className="absolute inset-0 bg-linear-to-r from-ink/90 to-ink/40" />
    </>
  );
}
