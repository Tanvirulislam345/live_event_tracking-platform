import type { Section } from '@/lib/api-types';
import { formatBdt } from '@/lib/format';

interface SectionFilterProps {
  sections: Section[];
  activeSection: Section;
  onChoose: (name: string) => void;
}

/** Price first: a customer on a phone picks a price and then sees only those seats. */
export function SectionFilter({ sections, activeSection, onChoose }: SectionFilterProps) {
  return (
    <div
      role="group"
      aria-label="Section"
      className="-mx-4 flex gap-2 overflow-x-auto p-1 px-4 lg:hidden"
    >
      {sections.map((section) => {
        const isActive = section === activeSection;

        return (
          <button
            key={section.name}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChoose(section.name)}
            className={`min-w-25 flex-1 rounded-lg border-2 px-2 py-2 text-left ${
              isActive ? 'border-indigo-700 bg-indigo-50' : 'border-slate-300 bg-white'
            }`}
          >
            <span className={`block text-sm ${isActive ? 'font-bold underline' : 'font-medium'}`}>
              {section.name}
            </span>
            <span className="block font-bold whitespace-nowrap">
              {formatBdt(section.pricePoisha)}
            </span>
            <span className="block text-xs text-slate-700">{countFreeSeats(section)} free</span>
          </button>
        );
      })}
    </div>
  );
}

function countFreeSeats({ rows }: Section): number {
  return rows.flatMap(({ seats }) => seats).filter(({ state }) => state === 'free').length;
}
