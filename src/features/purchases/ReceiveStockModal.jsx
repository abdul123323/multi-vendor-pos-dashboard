import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/modals/Modal';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/ui';
import { useReceivePurchase } from '@/hooks/useData';
import { cn, formatNumber, round2 } from '@/utils/helpers';
import { isWeightUnit } from '@/utils/pos';

const emptySerial = () => ({ serial: '', imei: '' });

/**
 * Receive stock against a purchase order. Batch-tracked products capture
 * batch number + expiry; serialized products capture one row per unit.
 */
export function ReceiveStockModal({ open, onClose, purchase, productMap }) {
  const [rows, setRows] = useState({});
  const [error, setError] = useState('');
  const receive = useReceivePurchase({ onSuccess: () => onClose() });

  useEffect(() => {
    if (!open || !purchase) return;
    const init = {};
    purchase.items.forEach((l) => {
      const remaining = round2(l.qty - (l.receivedQty || 0));
      const p = productMap[l.productId];
      init[l.productId] = {
        qty: remaining > 0 ? remaining : 0,
        batchNo: '',
        expiryDate: '',
        serials: p?.trackSerial && remaining > 0 ? Array.from({ length: Math.min(remaining, 50) }, emptySerial) : [],
      };
    });
    setRows(init);
    setError('');
  }, [open, purchase, productMap]);

  if (!purchase) return null;

  const patch = (pid, data) => setRows((r) => ({ ...r, [pid]: { ...r[pid], ...data } }));
  const patchSerial = (pid, idx, data) => setRows((r) => ({ ...r, [pid]: { ...r[pid], serials: r[pid].serials.map((s, i) => (i === idx ? { ...s, ...data } : s)) } }));

  const submit = async () => {
    setError('');
    const items = [];
    for (const l of purchase.items) {
      const p = productMap[l.productId];
      const row = rows[l.productId];
      if (!row) continue;
      const remaining = round2(l.qty - (l.receivedQty || 0));
      if (p?.trackSerial) {
        const serials = row.serials.map((s) => ({ serial: s.serial.trim(), imei: s.imei.trim() })).filter((s) => s.serial);
        if (!serials.length) continue;
        if (serials.length > remaining) return setError(`${l.name}: only ${remaining} unit(s) remaining`);
        const dup = serials.find((s, i) => serials.findIndex((x) => x.serial.toLowerCase() === s.serial.toLowerCase()) !== i);
        if (dup) return setError(`${l.name}: duplicate serial ${dup.serial}`);
        if (p.trackImei && serials.some((s) => s.imei && !/^\d{15}$/.test(s.imei))) return setError(`${l.name}: IMEI must be 15 digits`);
        items.push({ productId: l.productId, qty: serials.length, serials });
      } else {
        const qty = Number(row.qty) || 0;
        if (qty <= 0) continue;
        if (qty > remaining + 0.0001) return setError(`${l.name}: cannot receive more than ${remaining}`);
        if (p?.trackBatch && !row.batchNo.trim()) return setError(`${l.name}: enter a batch number`);
        if (p?.trackBatch && !row.expiryDate) return setError(`${l.name}: enter an expiry date`);
        items.push({ productId: l.productId, qty, batchNo: row.batchNo.trim() || undefined, expiryDate: row.expiryDate ? new Date(row.expiryDate).toISOString() : undefined });
      }
    }
    if (!items.length) return setError('Enter at least one quantity to receive');
    await receive.mutateAsync({ id: purchase.id, data: { items } });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={`Receive stock — ${purchase.poNumber}`}
      description={`From ${purchase.supplierName}. Received quantities are added to branch inventory immediately.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="success" onClick={submit} loading={receive.isPending}>Receive into stock</Button>
        </>
      }
    >
      <div className="space-y-4">
        {purchase.items.map((l) => {
          const p = productMap[l.productId];
          const row = rows[l.productId];
          const remaining = round2(l.qty - (l.receivedQty || 0));
          if (!row) return null;
          const done = remaining <= 0;
          return (
            <div key={l.productId} className={cn('rounded-lg border p-4 dark:border-slate-800', done && 'opacity-60')}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-white">{l.name}</p>
                  <p className="text-xs text-slate-500">
                    Ordered {formatNumber(l.qty, 3)} · received {formatNumber(l.receivedQty || 0, 3)} · <b className="text-slate-700 dark:text-slate-200">remaining {formatNumber(remaining, 3)}</b> {l.unit}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {p?.trackSerial && <Badge tone="blue">Serialized{p.trackImei ? ' + IMEI' : ''}</Badge>}
                  {p?.trackBatch && <Badge tone="amber">Batch & expiry</Badge>}
                  {done && <Badge tone="green">Fully received</Badge>}
                </div>
              </div>
              {!done && !p?.trackSerial && (
                <div className={cn('mt-3 grid gap-3', p?.trackBatch ? 'sm:grid-cols-3' : 'sm:grid-cols-3')}>
                  <label className="text-sm">
                    <span className="label">Quantity to receive</span>
                    <input type="number" min="0" max={remaining} step={isWeightUnit(l.unit) ? '0.001' : '1'} value={row.qty} onChange={(e) => patch(l.productId, { qty: e.target.value })} className="input" />
                  </label>
                  {p?.trackBatch && (
                    <>
                      <label className="text-sm">
                        <span className="label">Batch number<span className="text-red-500">*</span></span>
                        <input value={row.batchNo} onChange={(e) => patch(l.productId, { batchNo: e.target.value })} className="input" placeholder="e.g. B2612-401" />
                      </label>
                      <label className="text-sm">
                        <span className="label">Expiry date<span className="text-red-500">*</span></span>
                        <input type="date" value={row.expiryDate} onChange={(e) => patch(l.productId, { expiryDate: e.target.value })} className="input" />
                      </label>
                    </>
                  )}
                </div>
              )}
              {!done && p?.trackSerial && (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-slate-500">Enter one row per unit received ({row.serials.filter((s) => s.serial.trim()).length} of max {remaining}). Empty rows are ignored.</p>
                  {row.serials.map((s, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-6 text-right text-xs text-slate-400">{idx + 1}</span>
                      <input value={s.serial} onChange={(e) => patchSerial(l.productId, idx, { serial: e.target.value })} className="input h-9 flex-1 font-mono" placeholder="Serial number" data-scanner-input="true" aria-label={`Serial ${idx + 1}`} />
                      {p.trackImei && <input value={s.imei} onChange={(e) => patchSerial(l.productId, idx, { imei: e.target.value.replace(/\D/g, '').slice(0, 15) })} className="input h-9 flex-1 font-mono" placeholder="IMEI (15 digits)" aria-label={`IMEI ${idx + 1}`} />}
                      <button type="button" onClick={() => patch(l.productId, { serials: row.serials.filter((_, i) => i !== idx) })} className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10" aria-label="Remove row">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  {row.serials.length < remaining && (
                    <Button size="xs" variant="ghost" icon={Plus} onClick={() => patch(l.productId, { serials: [...row.serials, emptySerial()] })}>Add row</Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-400">{error}</p>}
      </div>
    </Modal>
  );
}
