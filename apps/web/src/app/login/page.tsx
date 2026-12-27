import Image from 'next/image';
import guitarPlayer from '@/assets/guitar-player.svg';
import { LoginForm } from '@/features/auth/login-form';

/** Accepts only a path of this site, so a prepared link cannot send anyone to another website. */
function toLocalPath(next: string | string[] | undefined): string {
  return typeof next === 'string' && /^\/(?![/\\])/.test(next) ? next : '/';
}

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { next } = await searchParams;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col p-4 md:justify-center md:py-8">
      {/* From a tablet on, both halves share one row, so they always have the same size. */}
      <div className="grid overflow-hidden rounded-card bg-surface shadow-card md:grid-cols-2 md:grid-rows-[minmax(min-content,min(40rem,100dvh-8rem))]">
        <div className="flex flex-col items-center justify-center gap-6 bg-brand-soft p-5 text-center md:gap-8 md:p-10">
          <Image
            src={guitarPlayer}
            alt=""
            preload
            className="h-36 w-auto md:h-[min(24rem,50dvh)] md:max-w-full"
          />
          <div className="hidden max-w-md md:block">
            <p className="text-xl font-semibold">Choose your own seats</p>
            <p className="mt-2 text-muted">
              See which seats are free right now, hold the ones you like and pay in a few minutes.
            </p>
          </div>
        </div>
        <section
          aria-label="Sign in"
          className="flex flex-col justify-center px-5 py-6 sm:px-10 md:px-6 lg:px-10"
        >
          <div className="mx-auto w-full max-w-sm">
            <h1 className="text-xl font-semibold sm:text-2xl">Sign in</h1>
            <p className="mt-1 mb-6 text-muted">Book seats or manage your events.</p>
            <LoginForm nextPath={toLocalPath(next)} />
          </div>
        </section>
      </div>
    </main>
  );
}
