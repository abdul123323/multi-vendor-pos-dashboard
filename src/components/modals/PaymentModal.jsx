import { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { Button } from '../common/Button';
import { Input, Select, Textarea } from '../forms/fields';
import { PAYMENT_METHODS } from '@/utils/constants';
import { round2 } from '@/utils/helpers';

/** Small reusable "record payment" dialog (customers, suppliers, sales, purchases) */
export function PaymentModal({ open, onClose, title = 'Record payment', description, max, money, onSubmit, loading, withNote = true }) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setAmount(max > 0 ? String(round2(max)) : '');
      setMethod('cash');
      setNote('');
      setError('');
    }
  }, [open, max]);

  const submit = async (e) => {
    e?.preventDefault();
    const amt = Number(amount);
    if (!(amt > 0)) return setError('Enter an amount greater than zero');
    if (max !== undefined && max > 0 && amt > max + 0.001) return setError(`Amount cannot exceed ${money ? money(max) : max}`);
    await onSubmit({ amount: round2(amt), method, note });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={loading}>Save payment</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Input label="Amount" type="number" step="0.01" min="0" value={amount} onChange={(e) => { setAmount(e.target.value); setError(''); }} error={error} hint={max > 0 && money ? `Outstanding: ${money(max)}` : undefined} autoFocus required />
        <Select label="Payment method" value={method} onChange={(e) => setMethod(e.target.value)} options={PAYMENT_METHODS} />
        {withNote && <Textarea label="Note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />}
      </form>
    </Modal>
  );
}
