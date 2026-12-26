'use client';

import Link from 'next/link';
import { Button, buttonStyle } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { useLogout, useOptionalProfile } from './use-session';

export function SiteHeader() {
  const profile = useOptionalProfile();
  const logout = useLogout();

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2 px-4">
        <Link href="/" className="flex min-h-11 shrink-0 items-center gap-2 font-bold sm:text-lg">
          <span className="-rotate-12 rounded-lg bg-brand p-1.5">
            <Icon name="ticket" />
          </span>
          Live Events
        </Link>
        {profile && (
          <div className="flex min-w-0 items-center gap-1 text-sm">
            <span className="hidden truncate px-2 text-muted sm:block">{profile.name}</span>
            {profile.role === 'customer' && (
              <Link href="/bookings" className={buttonStyle('ghost', 'shrink-0')}>
                My bookings
              </Link>
            )}
            <Button
              variant="ghost"
              onClick={() => logout.mutate()}
              isLoading={logout.isPending}
              className="shrink-0"
            >
              Sign out
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}
