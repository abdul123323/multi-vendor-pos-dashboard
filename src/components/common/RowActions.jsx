import { MoreHorizontal } from 'lucide-react';
import { Dropdown } from './Dropdown';

/** Kebab menu for table rows. Stops click propagation so rows can stay clickable. */
export function RowActions({ items }) {
  const visible = items.filter((i) => i && !i.hidden);
  if (!visible.length) return null;
  return (
    <div onClick={(e) => e.stopPropagation()} className="flex justify-end">
      <Dropdown
        width="w-44"
        trigger={
          <button type="button" className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800" aria-label="Row actions">
            <MoreHorizontal className="h-4 w-4" />
          </button>
        }
        items={visible}
      />
    </div>
  );
}
