import { useEffect, useMemo, useState } from 'react';
import { Modal } from '@/components/modals/Modal';
import { Button } from '@/components/common/Button';
import { Select, Switch, Textarea } from '@/components/forms/fields';
import { useProcessReturn } from '@/hooks/useData';
import { cn, round2, formatNumber } from '@/utils/helpers';
import { isWeightUnit } from '@/utils/pos';

export const REFUND_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card (reverse charge)' },
  { value: 'bank', label: 'Bank Transfer' },
  { value: 'credit', label: 'Store credit / customer account' },
];

const RETURN_REASONS = ['Defective / damaged', 'Wrong item', 'Customer changed mind', 'Expired product', 'Not as described', 'Other'];

/** Return / refund dialog for a single sale */
export function ReturnModal({ open, onClose, sale, money }) {
  const [qtys, setQtys] = useState({});
  const [serialSel, setSerialSel] = useState({});
  const [refundMethod, setRefundMethod] = useState('cash');
  const [reasonType, setReasonType] = useState(RETURN_REASONS[0]);
  const [reason, setReason] = useState('');
  const [restock, setRestock] = useState(true);
  const [error, setError] = useState('');
  const mutation = useProcessReturn({ onSuccess: () => onClose() });

  // serial ids already returned on earlier returns
  const returnedSerialIds = useMemo(() => new Set((sale?.returns || []).flatMap((r) => r.items.flatMap((i) => (i.serials || []).map((s) => s.id)))), [sale]);

  useEffect(() => {
    if (!open) return;
    setQtys({});
    setSerialSel({});
    setRefundMethod(sale?.paymentMethod === 'card' ? 'card' : sale?.paymentMethod === 'bank' ? 'bank' : 'cash');
    setReasonType(RETURN_REASONS[0]);
    setReason('');
    setRestock(true);
    setError('');
  }, [open, sale]);

  if (!sale) return null;
  const ratio = sale.subtotal ? (sale.subtotal - sale.discountTotal) / sale.subtotal : 1;
  const lineKey = (l, idx) => `${l.productId}-${idx}`;

  const lines = sale.items.map((l, idx) => {
    const key = lineKey(l, idx);
    const remaining = round2(l.qty - (l.returnedQty || 0));
    const serialized = l.serials?.length > 0;
    const availableSerials = serialized ? l.serials.filter((s) => !returnedSerialIds.has(s.id)) : [];
    const qty = serialized ? (serialSel[key] || []).length : Number(qtys[key] || 0);
    const base = l.price * qty * ratio;
    const amount = round2(base + base * ((l.taxRate || 0) / 100));
    return { l, idx, key, remaining, serialized, availableSerials, qty, amount };
  });
  const refundTotal = round2(lines.reduce((a, x) => a + x.amount, 0));

  const toggleSerial = (key, id) =>
    setSerialSel((s) => {
      const cur = s[key] || [];
      return { ...s, [key]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] };
    });

  const returnAll = () => {
    const q = {};
    const s = {};
    lines.forEach((x) => {
      if (x.serialized) s[x.key] = x.availableSerials.map((ser) => ser.id);
      else q[x.key] = x.remaining;
    });
    setQtys(q);
    setSerialSel(s);
    setError('');
  };

  const submit = async () => {
    setError('');
    for (const x of lines) {
      if (x.qty < 0 || x.qty > x.remaining + 0.0001) return setError(`Quantity for ${x.l.name} must be between 0 and ${x.remaining}`);
    }
    const items = lines
      .filter((x) => x.qty > 0)
      .map((x) => ({ productId: x.l.productId, variation: x.l.variation, qty: x.qty, serialIds: x.serialized ? serialSel[x.key] : undefined }));
    if (!items.length) return setError('Select at least one item to return');
    if (refundMethod === 'credit' && !sale.customerId) return setError('Store credit requires a registered customer on the sale');
    const fullReason = [reasonType, reason.trim()].filter(Boolean).join(' — ');
    await mutation.mutateAsync({ saleId: sale.id, data: { items, refundMethod, reason: fullReason, restock } });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={`Return items — ${sale.invoiceNo}`}
      description={`${sale.customerName} · paid ${money(sale.amountPaid)}`}
      footer={
        <>
          <div className="mr-auto text-sm">
            <span className="text-slate-500">Refund amount </span>
            <span className="text-lg font-semibold text-slate-900 tabular-nums dark:text-white">{money(refundTotal)}</span>
          </div>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="danger" onClick={submit} loading={mutation.isPending} disabled={refundTotal <= 0}>Process refund</Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-500">Choose the quantity (or serial numbers) being returned for each line.</p>
          <Button size="xs" variant="ghost" onClick={returnAll}>Return all</Button>
        </div>
        <div className="divide-y rounded-lg border dark:divide-slate-800">
          {lines.map((x) => (
            <div key={x.key} className={cn('flex flex-col gap-3 p-3 sm:flex-row sm:items-start', x.remaining <= 0 && 'opacity-50')}>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-slate-900 dark:text-white">{x.l.name}</p>
                <p className="text-xs text-slate-500">
                  Sold {formatNumber(x.l.qty, 3)} {x.l.unit} @ {money(x.l.price)} · already returned {formatNumber(x.l.returnedQty || 0, 3)}
                </p>
                {x.serialized && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {x.l.serials.map((s) => {
                      const done = returnedSerialIds.has(s.id);
                      const on = (serialSel[x.key] || []).includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          disabled={done}
                          onClick={() => toggleSerial(x.key, s.id)}
                          className={cn('rounded-md border px-2 py-1 font-mono text-xs', on ? 'border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-200' : 'border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300', done && 'cursor-not-allowed line-through opacity-60')}
                        >
                          {s.serial}{s.imei ? ` · ${s.imei}` : ''}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3 sm:w-56 sm:justify-end">
                {!x.serialized && (
                  <input
                    type="number"
                    min="0"
                    max={x.remaining}
                    step={isWeightUnit(x.l.unit) ? '0.001' : '1'}
                    disabled={x.remaining <= 0}
                    value={qtys[x.key] ?? ''}
                    placeholder="0"
                    onChange={(e) => setQtys((q) => ({ ...q, [x.key]: e.target.value }))}
                    className="input h-9 w-24 text-right"
                    aria-label={`Return quantity for ${x.l.name}`}
                  />
                )}
                <div className="w-24 text-right text-sm font-medium tabular-nums">{x.amount ? money(x.amount) : '—'}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Refund method" value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)} options={REFUND_METHODS.map((m) => ({ ...m, disabled: m.value === 'credit' && !sale.customerId }))} />
          <Select label="Reason" value={reasonType} onChange={(e) => setReasonType(e.target.value)} options={RETURN_REASONS.map((r) => ({ value: r, label: r }))} />
          <Textarea className="sm:col-span-2" label="Notes" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Condition of item, approval, etc." />
          <Switch className="sm:col-span-2" checked={restock} onChange={setRestock} label="Return items to stock" description={restock ? 'Quantities go back into branch inventory.' : 'Items will be recorded as defective and not restocked.'} />
        </div>
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-400">{error}</p>}
      </div>
    </Modal>
  );
}
