'use client';

import Link from 'next/link';
import { hasStatus } from '@/lib/api-client';
import { useLogout, useProfile } from './use-session';

export function SiteHeader() {
  const { data: profile, error } = useProfile();
  const logout = useLogout();

  return (
    <header className="border-b border-slate-300 bg-white">
      <div className="mx-auto flex min-h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="py-2 font-bold">
          Live Events
        </Link>
        {profile && !hasStatus(error, 401) && (
          <div className="flex min-w-0 items-center gap-3 text-sm">
            <span className="truncate">{profile.name}</span>
            <button
              type="button"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              className="min-h-11 shrink-0 px-2 font-semibold text-indigo-800 underline"
            >
              Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
