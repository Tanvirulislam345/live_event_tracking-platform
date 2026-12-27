import { Icon } from '@/components/ui/icon';
import { SEAT_LOOKS } from './seat-looks';

/** One line above the seats on a phone and a box beside them on a wide screen. */
export function SeatLegend() {
  return (
    <ul
      aria-label="What the seats mean"
      className="flex flex-wrap justify-center gap-x-3 gap-y-2 text-sm lg:grid lg:grid-cols-2 lg:content-center lg:justify-normal lg:rounded-card lg:bg-surface lg:p-4 lg:shadow-card"
    >
      {Object.values(SEAT_LOOKS).map(({ legend, style, icon }) => (
        <li key={legend} className="flex items-center gap-1.5">
          <span
            className={`flex size-6 items-center justify-center rounded-t-lg rounded-b border-2 border-b-3 ${style}`}
          >
            {icon && <Icon name={icon} className="size-3" />}
          </span>
          {legend}
        </li>
      ))}
    </ul>
  );
}
