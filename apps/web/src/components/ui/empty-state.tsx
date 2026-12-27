import type { ReactNode } from 'react';
import { Card } from './card';

/** Takes the place of a list without entries. The children can offer a next step. */
export function EmptyState({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <Card>
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <p className="text-muted">{text}</p>
        {children}
      </div>
    </Card>
  );
}
