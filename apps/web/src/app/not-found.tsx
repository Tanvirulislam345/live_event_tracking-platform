import Link from 'next/link';
import { buttonStyle } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <main className="flex flex-col items-center gap-4 px-4 py-16 text-center">
      <h1 className="text-xl font-semibold">This page does not exist</h1>
      <Link href="/" className={buttonStyle()}>
        See all events
      </Link>
    </main>
  );
}
