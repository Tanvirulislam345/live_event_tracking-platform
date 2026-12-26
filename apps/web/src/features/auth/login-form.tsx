'use client';

import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { getErrorMessage, hasStatus } from '@/lib/api-client';
import { useLogin } from './use-session';

const INPUT_STYLE = 'min-h-11 w-full rounded-lg border border-slate-500 bg-white px-3 text-base';

export function LoginForm({ nextPath }: { nextPath: string }) {
  const login = useLogin(nextPath);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    login.mutate({ email: String(form.get('email')), password: String(form.get('password')) });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {login.isError && (
        <Notice tone="error" title="You are not signed in">
          <p>
            {hasStatus(login.error, 400)
              ? 'Enter a valid email and your password.'
              : getErrorMessage(login.error)}
          </p>
        </Notice>
      )}
      <label className="block space-y-1">
        <span className="font-medium">Email</span>
        <input name="email" type="email" autoComplete="username" required className={INPUT_STYLE} />
      </label>
      <label className="block space-y-1">
        <span className="font-medium">Password</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={INPUT_STYLE}
        />
      </label>
      <Button type="submit" disabled={login.isPending} className="w-full">
        {login.isPending ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
