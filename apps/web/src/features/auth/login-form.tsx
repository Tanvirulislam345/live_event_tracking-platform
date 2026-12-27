'use client';

import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { TextField } from '@/components/ui/field';
import { PasswordField } from '@/components/ui/password-field';
import { getErrorMessage, hasStatus } from '@/lib/api-client';
import { useLogin } from './use-session';

export function LoginForm({ nextPath }: { nextPath: string }) {
  const login = useLogin(nextPath);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    login.mutate({ email: String(form.get('email')), password: String(form.get('password')) });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {login.isError && (
        <Notice tone="error" title="You are not signed in">
          {hasStatus(login.error, 400)
            ? 'Enter a valid email and your password.'
            : getErrorMessage(login.error)}
        </Notice>
      )}
      <TextField
        label="Email"
        name="email"
        type="email"
        placeholder="you@example.com"
        autoComplete="username"
        required
      />
      <PasswordField
        label="Password"
        name="password"
        placeholder="Your password"
        autoComplete="current-password"
        required
      />
      <Button type="submit" isLoading={login.isPending} className="w-full">
        {login.isPending ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
