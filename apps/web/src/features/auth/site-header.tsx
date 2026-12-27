'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { buttonStyle } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { useOptionalProfile } from './use-session';
import { UserMenu } from './user-menu';

/** Stays at the top of every page while the page scrolls. */
export function SiteHeader() {
  const profile = useOptionalProfile();
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 bg-brand">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
        <Link
          href="/"
          className="flex min-h-11 shrink-0 items-center gap-2 font-semibold sm:text-lg"
        >
          <span className="-rotate-12 rounded-control bg-ink p-1.5 text-white">
            <Icon name="ticket" />
          </span>
          Live Events
        </Link>
        {profile && (
          <div className="flex items-center gap-1 sm:gap-3">
            {profile.role === 'customer' && (
              <Link
                href="/bookings"
                aria-current={pathname === '/bookings' ? 'page' : undefined}
                className={buttonStyle('ghost', 'text-sm sm:text-base aria-[current]:bg-ink/10')}
              >
                My bookings
              </Link>
            )}
            <UserMenu profile={profile} />
          </div>
        )}
      </div>
    </header>
  );
}
