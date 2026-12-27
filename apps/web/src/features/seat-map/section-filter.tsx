import { Icon } from '@/components/ui/icon';
import { Money } from '@/components/ui/money';
import { TabBar } from '@/components/ui/tab-bar';
import type { Section } from '@/lib/api-types';

interface SectionFilterProps {
  sections: Section[];
  activeSection: Section;
  selected: string[];
  markedSeats: string[];
  onChoose: (name: string) => void;
}

/** Price first: a customer picks a price and then sees only those seats. */
export function SectionFilter({
  sections,
  activeSection,
  selected,
  markedSeats,
  onChoose,
}: SectionFilterProps) {
  const tabs = sections.map((section) => {
    const seats = section.rows.flatMap((row) => row.seats);
    // The other sections are hidden, so their tab reminds of the seats chosen there.
    const chosen = seats.filter(({ label }) => selected.includes(label)).length;
    const free = seats.filter(({ state }) => state === 'free').length;
    const isMarked = seats.some(({ label }) => markedSeats.includes(label));

    return {
      id: section.name,
      content: (
        <>
          <span className="flex items-center justify-between gap-2 text-sm font-medium">
            {section.name}
            {chosen > 0 && (
              <span className="flex items-center gap-0.5 rounded-full bg-accent-soft px-1.5 text-accent-strong">
                <Icon name="check" className="size-3" />
                {chosen}
                <span className="sr-only">chosen</span>
              </span>
            )}
            {isMarked && (
              <>
                <Icon name="alert" className="size-4" />
                <span className="sr-only">see the message</span>
              </>
            )}
          </span>
          <span className="block font-semibold sm:text-lg">
            <Money poisha={section.pricePoisha} />
          </span>
          <span className="block text-sm">{free} free</span>
        </>
      ),
    };
  });

  return <TabBar label="Section" tabs={tabs} activeId={activeSection.name} onChoose={onChoose} />;
}
