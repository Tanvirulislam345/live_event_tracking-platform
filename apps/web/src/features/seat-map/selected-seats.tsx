import { Icon } from '@/components/ui/icon';

interface SelectedSeatsProps {
  selected: string[];
  onRemove: (label: string) => void;
}

/** The chosen seats as chips. A tap removes one without searching for it on the map. */
export function SelectedSeats({ selected, onRemove }: SelectedSeatsProps) {
  return (
    <ul aria-label="Chosen seats" className="-mx-1 flex gap-1.5 overflow-x-auto p-1 lg:flex-wrap">
      {selected.map((label) => (
        <li key={label}>
          <button
            type="button"
            aria-label={`Remove ${label}`}
            onClick={() => onRemove(label)}
            className="flex min-h-9 items-center gap-1 rounded-full bg-accent-soft pr-2 pl-3 font-semibold whitespace-nowrap text-accent-strong hover:bg-brand-soft"
          >
            {label}
            <Icon name="close" className="size-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}
