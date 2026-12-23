import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/modals/Modal';
import { Button } from '@/components/common/Button';
import { Select, Textarea } from '@/components/forms/fields';
import { productHooks, useSerials, useTransferStock } from '@/hooks/useData';
import { useLookups } from '@/hooks/useLookups';
import { useAuthStore } from '@/store/authStore';
import { stockAt } from '@/utils/pos';
import { formatNumber } from '@/utils/helpers';

/** Multi-line stock transfer between two branches (serial-aware) */
export function TransferModal({ open, onClose }) {
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  const { branchOptions } = useLookups();
  const { data: products = [] } = productHooks.useList();
  const { data: serials = [] } = useSerials();
  const transfer = useTransferStock({ onSuccess: () => onClose() });
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setFrom(activeBranchId || '');
      setTo(branchOptions.find((b) => b.value !== activeBranchId)?.value || '');
      setLines([{ productId: '', qty: '', serialIds: [] }]);
      setNote('');
      setError('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const available = useMemo(() => products.filter((p) => p.status !== 'archived' && stockAt(p, from) > 0), [products, from]);
  const pmap = Object.fromEntries(products.map((p) => [p.id, p]));
  const setLine = (i, patch) => setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  const submit = () => {
    setError('');
    if (!from || !to) return setError('Choose both branches');
    if (from === to) return setError('Source and destination must be different');
    const items = lines.filter((l) => l.productId);
    if (!items.length) return setError('Add at least one product');
    for (const l of items) {
      const p = pmap[l.productId];
      if (p.trackSerial) {
        if (!l.serialIds.length) return setError(`Select serial numbers for ${p.name}`);
      } else {
        const q = Number(l.qty);
        if (!(q > 0)) return setError(`Enter a quantity for ${p.name}`);
        if (q > stockAt(p, from)) return setError(`Only ${stockAt(p, from)} ${p.unit} of ${p.name} at source branch`);
      }
    }
    transfer.mutate({ fromBranchId: from, toBranchId: to, note, items: items.map((l) => ({ productId: l.productId, qty: Number(l.qty) || l.serialIds.length, serialIds: l.serialIds })) });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Stock transfer"
      description="Move stock between branches. Batches and serial numbers move with the goods."
      footer={
        <>
          {error && <p className="mr-auto text-sm text-red-600">{error}</p>}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={transfer.isPending}>Complete transfer</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="From branch" value={from} onChange={(e) => { setFrom(e.target.value); setLines([{ productId: '', qty: '', serialIds: [] }]); }} options={branchOptions} placeholder="Select" required />
          <Select label="To branch" value={to} onChange={(e) => setTo(e.target.value)} options={branchOptions.filter((b) => b.value !== from)} placeholder="Select" required />
        </div>
        <div className="space-y-3">
          {lines.map((l, i) => {
            const p = pmap[l.productId];
            const units = p?.trackSerial ? serials.filter((s) => s.productId === p.id && s.branchId === from && s.status === 'in_stock') : [];
            return (
              <div key={i} className="rounded-lg border p-3">
                <div className="grid items-end gap-3 sm:grid-cols-[1fr_160px_auto]">
                  <Select label={i === 0 ? 'Product' : undefined} value={l.productId} onChange={(e) => setLine(i, { productId: e.target.value, qty: '', serialIds: [] })} placeholder="Select product" options={available.map((x) => ({ value: x.id, label: `${x.name} (${formatNumber(stockAt(x, from), 2)} ${x.unit})`, disabled: lines.some((o, j) => j !== i && o.productId === x.id) }))} />
                  {p && !p.trackSerial ? (
                    <div>
                      {i === 0 && <p className="label">Quantity</p>}
                      <input type="number" min="0" step={p.isWeighted ? '0.001' : '1'} value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value })} className="input" placeholder={`max ${formatNumber(stockAt(p, from), 2)}`} />
                    </div>
                  ) : <div className="text-sm text-slate-500">{p ? `${l.serialIds.length} selected` : ''}</div>}
                  <Button variant="ghost" size="icon" onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))} disabled={lines.length === 1} aria-label="Remove line"><Trash2 className="h-4 w-4 text-red-500" /></Button>
                </div>
                {p?.trackSerial && (
                  <div className="mt-3 grid max-h-36 gap-1 overflow-y-auto sm:grid-cols-3">
                    {units.map((s) => (
                      <label key={s.id} className="flex items-center gap-2 rounded px-2 py-1 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">
                        <input type="checkbox" className="accent-brand-600" checked={l.serialIds.includes(s.id)} onChange={(e) => setLine(i, { serialIds: e.target.checked ? [...l.serialIds, s.id] : l.serialIds.filter((x) => x !== s.id) })} />
                        <span className="font-mono">{s.serial}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          <Button variant="secondary" size="sm" icon={Plus} onClick={() => setLines((ls) => [...ls, { productId: '', qty: '', serialIds: [] }])}>Add product</Button>
        </div>
        <Textarea label="Note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </Modal>
  );
}
