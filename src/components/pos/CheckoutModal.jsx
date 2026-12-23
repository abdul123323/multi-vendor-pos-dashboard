import { useEffect, useMemo, useState } from 'react';
import { Banknote, CreditCard, Landmark, Split, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { Modal } from '@/components/modals/Modal';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/forms/fields';
import { PAYMENT_METHODS } from '@/utils/constants';
import { cn, round2 } from '@/utils/helpers';

const MODES = [
  { value: 'cash', label: 'Cash', icon: Banknote },
  { value: 'card', label: 'Card', icon: CreditCard },
  { value: 'bank', label: 'Bank Transfer', icon: Landmark },
  { value: 'split', label: 'Split', icon: Split },
];

/** Build quick-cash suggestions: exact, next round notes, plus configured amounts */
function quickAmounts(total, configured = []) {
  const set = new Set([round2(total)]);
  [1, 5, 10, 50, 100, 500, 1000].forEach((step) => {
    const v = Math.ceil(total / step) * step;
    if (v > total) set.add(v);
  });
  configured.forEach((v) => v >= total && set.add(v));
  return [...set].sort((a, b) => a - b).slice(0, 6);
}

/**
 * Payment step. Validates the tendered amount and produces the payments
 * array the sales service expects: [{ method, amount, reference }].
 * Cash over-tender becomes change; card/bank can never exceed the total.
 * Under-payment is only allowed when a customer is selected (balance on account).
 */
export function CheckoutModal({ open, onClose, total, money, customerName, hasCustomer, quickCash, defaultMethod = 'cash', onConfirm, loading }) {
  const [mode, setMode] = useState(defaultMethod);
  const [received, setReceived] = useState('');
  const [reference, setReference] = useState('');
  const [split, setSplit] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setMode(defaultMethod || 'cash');
    setReceived(String(round2(total)));
    setReference('');
    setSplit([{ method: 'cash', amount: '' }, { method: 'card', amount: '' }]);
    setError('');
  }, [open, total, defaultMethod]);

  const payments = useMemo(() => {
    if (mode === 'split') return split.map((s) => ({ method: s.method, amount: round2(Number(s.amount) || 0), reference: s.reference || '' })).filter((p) => p.amount > 0);
    return [{ method: mode, amount: round2(Number(received) || 0), reference }];
  }, [mode, split, received, reference]);

  const paid = round2(payments.reduce((a, p) => a + p.amount, 0));
  const cashPaid = round2(payments.filter((p) => p.method === 'cash').reduce((a, p) => a + p.amount, 0));
  const nonCash = round2(paid - cashPaid);
  const change = round2(Math.max(0, paid - total));
  const due = round2(Math.max(0, total - paid));

  const validate = () => {
    if (total <= 0) return 'Total must be greater than zero';
    if (paid <= 0 && !hasCustomer) return 'Enter the amount received';
    if (nonCash > total + 0.001) return 'Card / bank amounts cannot exceed the total';
    if (change > 0 && cashPaid < change) return 'Change can only be given from cash';
    if (due > 0 && !hasCustomer) return `Amount received is ${money(due)} short. Select a customer to record the balance on account.`;
    return '';
  };

  const submit = (e) => {
    e?.preventDefault();
    const err = validate();
    if (err) return setError(err);
    onConfirm({ payments: payments.filter((p) => p.amount > 0), change, due });
  };

  const setSplitRow = (idx, patch) => { setSplit((rows) => rows.map((r, i) => (i === idx ? { ...r, ...patch } : r))); setError(''); };

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      closeOnBackdrop={!loading}
      title="Payment"
      description={`Customer: ${customerName}`}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>Back to cart</Button>
          <Button variant="success" icon={CheckCircle2} onClick={submit} loading={loading} size="lg">Complete sale</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5">
        <div className="rounded-xl bg-slate-900 px-5 py-4 text-white dark:bg-slate-800">
          <p className="text-xs tracking-wide text-slate-400 uppercase">Amount due</p>
          <p className="text-3xl font-bold tabular-nums">{money(total)}</p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => { setMode(m.value); setError(''); if (m.value !== 'cash' && m.value !== 'split') setReceived(String(round2(total))); }}
              className={cn(
                'flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3 text-sm font-medium transition',
                mode === m.value ? 'border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-500/20 dark:bg-brand-600/10 dark:text-brand-200' : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300',
              )}
            >
              <m.icon className="h-5 w-5" />
              {m.label}
            </button>
          ))}
        </div>

        {mode === 'cash' && (
          <div>
            <Input label="Amount received" type="number" step="0.01" min="0" inputMode="decimal" value={received} onChange={(e) => { setReceived(e.target.value); setError(''); }} autoFocus onFocus={(e) => e.target.select()} inputClassName="text-lg font-semibold" />
            <div className="mt-2 flex flex-wrap gap-2">
              {quickAmounts(total, quickCash).map((v, i) => (
                <button key={v} type="button" onClick={() => { setReceived(String(v)); setError(''); }} className="rounded-lg border px-3 py-1.5 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
                  {i === 0 ? 'Exact' : money(v)}
                </button>
              ))}
            </div>
          </div>
        )}

        {(mode === 'card' || mode === 'bank') && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Amount" type="number" step="0.01" min="0" value={received} onChange={(e) => { setReceived(e.target.value); setError(''); }} hint={hasCustomer ? 'Pay less to put the rest on account' : undefined} />
            <Input label={mode === 'card' ? 'Card reference / last 4 digits' : 'Transfer reference'} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Optional" />
          </div>
        )}

        {mode === 'split' && (
          <div className="space-y-2">
            {split.map((row, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                <select className="input" value={row.method} onChange={(e) => setSplitRow(idx, { method: e.target.value })} aria-label="Payment method">
                  {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
                <input className="input" type="number" step="0.01" min="0" placeholder="Amount" value={row.amount} onChange={(e) => setSplitRow(idx, { amount: e.target.value })} aria-label="Amount" />
                <Button variant="ghost" size="icon" icon={Trash2} disabled={split.length <= 1} onClick={() => setSplit((r) => r.filter((_, i) => i !== idx))} aria-label="Remove payment row" />
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" icon={Plus} onClick={() => setSplit((r) => [...r, { method: 'cash', amount: '' }])}>Add payment</Button>
              {due > 0 && (
                <Button variant="ghost" size="sm" onClick={() => {
                  const idx = split.findIndex((r) => !(Number(r.amount) > 0));
                  if (idx >= 0) setSplitRow(idx, { amount: String(due) });
                  else setSplit((r) => [...r, { method: 'cash', amount: String(due) }]);
                }}>
                  Fill remaining {money(due)}
                </Button>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3 rounded-xl border p-4 text-center dark:border-slate-700">
          <Stat label="Received" value={money(paid)} />
          <Stat label="Change" value={money(change)} tone={change > 0 ? 'text-emerald-600' : ''} />
          <Stat label={hasCustomer ? 'On account' : 'Remaining'} value={money(due)} tone={due > 0 ? 'text-amber-600' : ''} />
        </div>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-400">{error}</p>}
      </form>
    </Modal>
  );
}

const Stat = ({ label, value, tone }) => (
  <div>
    <p className="text-xs text-slate-500">{label}</p>
    <p className={cn('text-lg font-semibold tabular-nums text-slate-900 dark:text-white', tone)}>{value}</p>
  </div>
);
