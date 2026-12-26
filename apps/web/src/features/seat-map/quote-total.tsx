import { Skeleton } from '@/components/ui/skeleton';
import { formatBdt } from '@/lib/format';
import { useQuote } from './use-quote';

/** The amount to pay for the chosen seats. */
export function QuoteTotal({ slug, selected }: { slug: string; selected: string[] }) {
  const { data, isError, isPlaceholderData } = useQuote(slug, selected);

  if (isError) return <p className="text-sm">The price did not load. You see it after holding.</p>;

  return (
    <div className="min-w-0">
      {data ? (
        <p
          className={`text-2xl leading-none font-bold whitespace-nowrap transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}
        >
          {formatBdt(data.payablePoisha)}
        </p>
      ) : (
        <Skeleton className="h-6 w-28 rounded-lg" />
      )}
      <p className="mt-1 text-sm text-muted">Total with fee and VAT</p>
    </div>
  );
}
