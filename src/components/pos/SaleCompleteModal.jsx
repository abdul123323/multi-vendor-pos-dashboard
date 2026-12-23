import { useState } from 'react';
import { CheckCircle2, Printer, FileText, ShoppingCart, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Modal } from '@/components/modals/Modal';
import { Button } from '@/components/common/Button';
import { Receipt } from './Receipt';
import { printElement } from '@/utils/print';

/** Shown after a successful checkout: summary, receipt preview, print options */
export function SaleCompleteModal({ sale, onClose, business, branch, settings, money }) {
  const [variant, setVariant] = useState('thermal');
  if (!sale) return null;

  const print = (v) => {
    setVariant(v);
    setTimeout(
      () => printElement('pos-receipt-print', sale.invoiceNo, {
        heading: false,
        pageCss: v === 'thermal' ? `@page { size: ${settings?.receipt?.paperWidth || '80mm'} auto; margin: 4mm; }` : '@page { size: A4; margin: 14mm; }',
      }),
      60,
    );
  };

  return (
    <Modal
      open={!!sale}
      onClose={onClose}
      size="lg"
      title="Sale completed"
      description={`Invoice ${sale.invoiceNo}`}
      footer={
        <>
          <Button variant="secondary" icon={FileText} onClick={() => print('a4')}>A4 invoice</Button>
          <Button variant="secondary" icon={Printer} onClick={() => print('thermal')}>Print receipt</Button>
          <Button icon={ShoppingCart} onClick={onClose} autoFocus>New sale</Button>
        </>
      }
    >
      <div className="grid gap-5 md:grid-cols-[1fr_auto]">
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl bg-emerald-50 p-4 dark:bg-emerald-500/10">
            <CheckCircle2 className="h-9 w-9 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold text-emerald-900 dark:text-emerald-300">Payment successful</p>
              <p className="text-sm text-emerald-800/80 dark:text-emerald-300/80">Inventory has been updated for this branch.</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Item label="Total" value={money(sale.total)} big />
            <Item label="Paid" value={money(sale.amountPaid)} big />
            <Item label="Change" value={money(sale.change)} big tone={sale.change > 0 ? 'text-emerald-600' : ''} />
            <Item label="Balance due" value={money(sale.amountDue)} big tone={sale.amountDue > 0 ? 'text-amber-600' : ''} />
            <Item label="Customer" value={sale.customerName} />
            <Item label="Items" value={sale.items.length} />
          </dl>
          <Link to={`/app/sales/${sale.id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline">
            Open sale details <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="max-h-[55vh] overflow-y-auto rounded-xl border bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/40">
          <div id="pos-receipt-print">
            <Receipt sale={sale} business={business} branch={branch} settings={settings} variant={variant} />
          </div>
        </div>
      </div>
    </Modal>
  );
}

const Item = ({ label, value, big, tone }) => (
  <div className="rounded-lg border p-3 dark:border-slate-700">
    <dt className="text-xs text-slate-500">{label}</dt>
    <dd className={`${big ? 'text-lg font-semibold' : 'font-medium'} text-slate-900 tabular-nums dark:text-white ${tone || ''}`}>{value}</dd>
  </div>
);
