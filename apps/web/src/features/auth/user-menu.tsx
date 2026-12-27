import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { Profile } from '@/lib/api-types';
import { useLogout } from './use-session';

const MENU_ID = 'user-menu';

/**
 * The avatar and the menu behind it. The browser opens the popover, closes it with Escape or a click
 * outside and gives the focus back, so this needs no state.
 */
export function UserMenu({ profile }: { profile: Profile }) {
  const logout = useLogout();

  return (
    <>
      <button
        type="button"
        popoverTarget={MENU_ID}
        aria-label={`Your account, ${profile.name}`}
        className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-ink/10"
      >
        <Avatar name={profile.name} />
      </button>
      {/* Ends at the right edge of the navbar content, which is at most 72rem wide. */}
      <div
        id={MENU_ID}
        popover="auto"
        className="inset-auto top-17 right-[max(1rem,50%-35rem)] w-64 rounded-card border border-line bg-surface p-2 text-ink shadow-card"
      >
        <div className="border-b border-line px-3 pt-2 pb-3">
          <p className="truncate font-semibold">{profile.name}</p>
          <p className="truncate text-sm text-muted">{profile.email}</p>
        </div>
        <Button
          variant="ghost"
          onClick={() => logout.mutate()}
          isLoading={logout.isPending}
          className="mt-2 w-full justify-start"
        >
          <Icon name="signOut" />
          Sign out
        </Button>
      </div>
    </>
  );
}
