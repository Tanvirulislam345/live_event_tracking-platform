import { StageScene } from '@/components/stage-scene';
import { LoginForm } from '@/features/auth/login-form';

/** Accepts only a path of this site, so a prepared link cannot send anyone to another website. */
function toLocalPath(next: string | string[] | undefined): string {
  return typeof next === 'string' && /^\/(?![/\\])/.test(next) ? next : '/';
}

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { next } = await searchParams;

  return (
    <main className="grid flex-1 grid-rows-[auto_1fr] md:grid-cols-[1.2fr_1fr] md:grid-rows-1">
      <StageScene className="h-52 w-full md:h-full" />
      <div className="flex flex-col bg-surface md:justify-center px-5 py-8 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <h1 className="mb-6 text-2xl font-semibold">Sign in</h1>
          <LoginForm nextPath={toLocalPath(next)} />
        </div>
      </div>
    </main>
  );
}
