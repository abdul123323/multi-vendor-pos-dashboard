import { PlayCircle, Trash2, PauseCircle } from 'lucide-react';
import { Modal } from '@/components/modals/Modal';
import { Button } from '@/components/common/Button';
import { calculateCart } from '@/utils/pos';
import { formatDateTime } from '@/utils/helpers';

/** List of parked carts with resume / discard actions */
export function HeldCartsModal({ open, onClose, heldCarts, onResume, onDelete, money, pricesIncludeTax }) {
  return (
    <Modal open={open} onClose={onClose} title="Held carts" description="Parked sales waiting to be completed" size="md">
      {heldCarts.length === 0 ? (
        <div className="flex flex-col items-center py-10 text-center">
          <PauseCircle className="mb-2 h-9 w-9 text-slate-300" />
          <p className="font-medium">No held carts</p>
          <p className="text-sm text-slate-500">Use Hold to park the current cart and serve another customer.</p>
        </div>
      ) : (
        <ul className="divide-y rounded-lg border dark:divide-slate-800 dark:border-slate-700">
          {heldCarts.map((h) => {
            const t = calculateCart(h.items, h.discount, { pricesIncludeTax });
            return (
              <li key={h.id} className="flex items-center gap-3 p-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{h.label}</p>
                  <p className="text-xs text-slate-500">
                    {h.items.length} line{h.items.length === 1 ? '' : 's'} · {h.customer?.name || 'Walk-in'} · {formatDateTime(h.heldAt)}
                  </p>
                </div>
                <span className="font-semibold tabular-nums">{money(t.total)}</span>
                <Button size="sm" icon={PlayCircle} onClick={() => onResume(h.id)}>Resume</Button>
                <Button size="icon-sm" variant="ghost" icon={Trash2} onClick={() => onDelete(h.id)} aria-label="Discard held cart" />
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
