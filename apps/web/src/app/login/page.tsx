import { LoginForm } from '@/features/auth/login-form';

/** Accepts only a path of this site, so a prepared link cannot send anyone to another website. */
function toLocalPath(next: string | string[] | undefined): string {
  return typeof next === 'string' && /^\/(?![/\\])/.test(next) ? next : '/';
}

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { next } = await searchParams;

  return (
    <main className="mx-auto max-w-sm px-4 py-10">
      <h1 className="mb-6 text-2xl font-bold">Sign in</h1>
      <LoginForm nextPath={toLocalPath(next)} />
    </main>
  );
}
