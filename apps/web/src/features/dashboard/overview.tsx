import { AsyncBoundary } from '@/components/ui/async-boundary';
import { Skeleton } from '@/components/ui/skeleton';
import type { DateRange } from './date-range';
import { PaymentProblemList } from './payment-problem-list';
import { ReportCard } from './report-card';
import { RevenueChart } from './revenue-chart';
import { SalesTotals } from './sales-totals';
import { SectionOccupancy } from './section-occupancy';

interface OverviewProps {
  slug: string;
  timeZone: string;
  range: DateRange;
}

/** The first tab: the totals, the chart and beside it what needs a look. */
export function Overview({ slug, timeZone, range }: OverviewProps) {
  return (
    <div className="space-y-5">
      <AsyncBoundary loading={<Skeleton className="h-28 rounded-card" />}>
        <SalesTotals slug={slug} range={range} />
      </AsyncBoundary>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <ReportCard title="Revenue by day" loading={<Skeleton className="h-72" />}>
          <RevenueChart slug={slug} range={range} />
        </ReportCard>
        <div className="space-y-5">
          <ReportCard title="Payments that need a check" loading={<Skeleton className="h-20" />}>
            <PaymentProblemList slug={slug} timeZone={timeZone} />
          </ReportCard>
          <ReportCard title="Seats sold by section" loading={<Skeleton className="h-44" />}>
            <SectionOccupancy slug={slug} range={range} />
          </ReportCard>
        </div>
      </div>
    </div>
  );
}
