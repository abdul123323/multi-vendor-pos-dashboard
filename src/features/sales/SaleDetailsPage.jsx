import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, FileText, HandCoins, Printer, RotateCcw, Truck, Wrench, Receipt as ReceiptIcon, User, Store } from 'lucide-react';
import { Badge, Card, CardHeader, ErrorState, InfoList, PageHeader, PageSkeleton, StatusBadge, EmptyState } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { Dropdown } from '@/components/common/Dropdown';
import { Input, Select, Textarea } from '@/components/forms/fields';
import { PaymentModal } from '@/components/modals/PaymentModal';
import { Receipt } from '@/components/pos/Receipt';
import { useRecordSalePayment, useSale, useSettings, useUpdateFulfillment } from '@/hooks/useData';
import { useLookups, useMoney } from '@/hooks/useLookups';
import { useAuthStore, usePermission } from '@/store/authStore';
import { DELIVERY_STATUSES, INSTALLATION_STATUSES, PAYMENT_METHOD_LABEL } from '@/utils/constants';
import { formatDate, formatDateTime, formatNumber, titleCase } from '@/utils/helpers';
import { printElement } from '@/utils/print';
import { ReturnModal, REFUND_METHODS } from './ReturnModal';

const statusOptions = (list) => list.map((s) => ({ value: s, label: titleCase(s.replace(/_/g, ' ')) }));
const toLocalInput = (iso) => (iso ? iso.slice(0, 16) : '');

export default function SaleDetailsPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const money = useMoney();
  const business = useAuthStore((s) => s.business);
  const { branchMap } = useLookups();
  const { data: settings } = useSettings();
  const { data: sale, isLoading, error, refetch } = useSale(id);
  const canManageSales = usePermission('sales.view');
  const [payOpen, setPayOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [printVariant, setPrintVariant] = useState('thermal');
  const pay = useRecordSalePayment({ onSuccess: () => setPayOpen(false) });

  const doPrint = (variant) => {
    setPrintVariant(variant);
    // let React render the chosen variant before printing
    setTimeout(() => printElement('sale-print-area', `${sale.invoiceNo}`, { heading: false, pageCss: variant === 'thermal' ? '@page { size: 80mm auto; margin: 4mm; }' : '@page { size: A4; margin: 14mm; }' }), 60);
  };

  // deep-links from the list: ?print=1 / ?return=1
  useEffect(() => {
    if (!sale) return;
    if (params.get('return') === '1' && sale.status !== 'returned') setReturnOpen(true);
    if (params.get('print') === '1') doPrint('a4');
    if (params.get('return') || params.get('print')) setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sale?.id]);

  if (isLoading) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const branch = branchMap[sale.branchId];
  const returnable = sale.status !== 'returned' && sale.items.some((i) => i.qty - (i.returnedQty || 0) > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={<Link to="/app/sales" className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Sales</Link>}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {sale.invoiceNo}
            <StatusBadge status={sale.status} />
            <StatusBadge status={sale.paymentStatus} />
          </span>
        }
        description={`${formatDateTime(sale.createdAt)} · ${branch?.name || 'Branch'} · Cashier ${sale.cashierName || '—'}`}
        actions={
          <>
            <Dropdown
              align="right"
              trigger={<Button variant="secondary" icon={Printer}>Print</Button>}
              items={[
                { label: 'Thermal receipt', icon: ReceiptIcon, onClick: () => doPrint('thermal') },
                { label: 'A4 invoice', icon: FileText, onClick: () => doPrint('a4') },
              ]}
            />
            {sale.amountDue > 0 && <Button variant="secondary" icon={HandCoins} onClick={() => setPayOpen(true)}>Record payment</Button>}
            {canManageSales && returnable && <Button variant="danger" icon={RotateCcw} onClick={() => setReturnOpen(true)}>Return / refund</Button>}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="overflow-hidden">
            <CardHeader title="Items" subtitle={`${sale.items.length} line(s)`} />
            <div className="scrollbar-thin overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead className="border-b bg-slate-50/80 dark:bg-slate-900/60">
                  <tr>
                    <th className="th">Product</th>
                    <th className="th text-right">Qty</th>
                    <th className="th text-right">Price</th>
                    <th className="th text-right">Tax</th>
                    <th className="th text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sale.items.map((i, idx) => (
                    <tr key={idx} className="align-top">
                      <td className="td">
                        <Link to={`/app/products/${i.productId}`} className="font-medium text-slate-900 hover:text-brand-600 dark:text-white">{i.name}</Link>
                        <p className="font-mono text-xs text-slate-500">{i.sku}</p>
                        {i.serials?.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {i.serials.map((s) => <Badge key={s.id} tone="blue">S/N {s.serial}{s.imei ? ` · IMEI ${s.imei}` : ''}</Badge>)}
                          </div>
                        )}
                        {i.batchAllocations?.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {i.batchAllocations.map((b, bi) => <Badge key={bi} tone="amber">Batch {b.batchNo} · {formatNumber(b.qty, 3)}{b.expiryDate ? ` · exp ${formatDate(b.expiryDate)}` : ''}</Badge>)}
                          </div>
                        )}
                        {i.returnedQty > 0 && <p className="mt-1 text-xs font-medium text-violet-600">Returned: {formatNumber(i.returnedQty, 3)}</p>}
                      </td>
                      <td className="td text-right tabular-nums">{formatNumber(i.qty, 3)} <span className="text-xs text-slate-500">{i.unit}</span></td>
                      <td className="td text-right tabular-nums">{money(i.price)}</td>
                      <td className="td text-right tabular-nums">{i.taxRate}%</td>
                      <td className="td text-right font-medium tabular-nums">{money(i.price * i.qty)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="ml-auto max-w-sm space-y-1.5 border-t p-5 text-sm">
              <TotalRow label="Subtotal" value={money(sale.subtotal)} />
              {sale.discountTotal > 0 && <TotalRow label={`Discount${sale.discountType === 'percent' ? ` (${sale.discountValue}%)` : ''}`} value={`−${money(sale.discountTotal)}`} />}
              {(sale.taxBreakdown?.length ? sale.taxBreakdown.filter((t) => t.amount > 0) : [{ rate: '', amount: sale.taxTotal }]).map((t) => (
                <TotalRow key={t.rate} label={`${settings?.tax?.taxName || 'Tax'} ${t.rate !== '' ? `${t.rate}%` : ''}`} value={money(t.amount)} />
              ))}
              <TotalRow label="Total" value={money(sale.total)} strong />
              <TotalRow label="Paid" value={money(sale.amountPaid)} />
              {sale.change > 0 && <TotalRow label="Change given" value={money(sale.change)} />}
              {sale.amountDue > 0 && <TotalRow label="Balance due" value={money(sale.amountDue)} danger />}
              {sale.refundedTotal > 0 && <TotalRow label="Refunded" value={`−${money(sale.refundedTotal)}`} />}
            </div>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader title="Returns & refunds" subtitle={sale.returns?.length ? `${sale.returns.length} return(s)` : undefined} />
            {sale.returns?.length ? (
              <div className="divide-y dark:divide-slate-800">
                {sale.returns.map((r) => (
                  <div key={r.id} className="p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-medium text-slate-900 dark:text-white">{r.returnNo}</span>
                        <span className="ml-2 text-slate-500">{formatDateTime(r.createdAt)} · by {r.processedBy}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone="purple">{REFUND_METHODS.find((m) => m.value === r.refundMethod)?.label || r.refundMethod}</Badge>
                        {!r.restock && <Badge tone="red">Not restocked</Badge>}
                        <span className="font-semibold tabular-nums">{money(r.refundAmount)}</span>
                      </div>
                    </div>
                    <ul className="mt-2 space-y-0.5 text-slate-600 dark:text-slate-300">
                      {r.items.map((it, k) => (
                        <li key={k}>
                          {formatNumber(it.qty, 3)} × {it.name}
                          {it.serials?.length ? <span className="text-xs text-slate-500"> ({it.serials.map((s) => s.serial).join(', ')})</span> : null}
                        </li>
                      ))}
                    </ul>
                    {r.reason && <p className="mt-1 text-xs text-slate-500">Reason: {r.reason}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={RotateCcw} title="No returns" description="Nothing has been returned on this invoice." className="py-8" />
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Details" />
            <div className="p-5">
              <InfoList
                cols={1}
                items={[
                  { label: 'Customer', value: sale.customerId ? <Link className="inline-flex items-center gap-1 text-brand-600 hover:underline" to={`/app/customers/${sale.customerId}`}><User className="h-3.5 w-3.5" />{sale.customerName}</Link> : sale.customerName },
                  { label: 'Branch', value: <span className="inline-flex items-center gap-1"><Store className="h-3.5 w-3.5 text-slate-400" />{branch?.name || '—'}</span> },
                  { label: 'Cashier', value: sale.cashierName },
                  { label: 'Payment method', value: PAYMENT_METHOD_LABEL[sale.paymentMethod] || sale.paymentMethod },
                  sale.note ? { label: 'Note', value: sale.note } : null,
                ]}
              />
            </div>
          </Card>
          <Card>
            <CardHeader title="Payments" />
            <ul className="divide-y text-sm dark:divide-slate-800">
              {sale.payments?.length ? (
                sale.payments.map((p, i) => (
                  <li key={i} className="flex items-center justify-between px-5 py-3">
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white">{PAYMENT_METHOD_LABEL[p.method] || p.method}</p>
                      <p className="text-xs text-slate-500">{p.reference || 'At checkout'}{p.paidAt ? ` · ${formatDateTime(p.paidAt)}` : ''}</p>
                    </div>
                    <span className="font-medium tabular-nums">{money(p.amount)}</span>
                  </li>
                ))
              ) : (
                <li className="px-5 py-4 text-slate-500">No payments recorded — sold on account.</li>
              )}
            </ul>
          </Card>
          {sale.delivery && <FulfillmentCard sale={sale} kind="delivery" />}
          {sale.installation && <FulfillmentCard sale={sale} kind="installation" />}
        </div>
      </div>

      {/* Hidden printable invoice */}
      <div className="hidden">
        <div id="sale-print-area">
          <Receipt sale={sale} business={business} branch={branch} settings={settings} variant={printVariant} />
        </div>
      </div>

      <PaymentModal open={payOpen} onClose={() => setPayOpen(false)} title="Record payment" description={`Balance payment on ${sale.invoiceNo}`} max={sale.amountDue} money={money} withNote={false} loading={pay.isPending} onSubmit={(data) => pay.mutateAsync({ id: sale.id, data: { amount: data.amount, method: data.method } })} />
      <ReturnModal open={returnOpen} onClose={() => setReturnOpen(false)} sale={sale} money={money} />
    </div>
  );
}

function TotalRow({ label, value, strong, danger }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? 'border-t pt-2 text-base font-semibold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'} ${danger ? 'font-semibold text-red-600 dark:text-red-400' : ''}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

/** Appliance delivery / installation record editor */
function FulfillmentCard({ sale, kind }) {
  const isDelivery = kind === 'delivery';
  const record = sale[kind];
  const [form, setForm] = useState(record);
  const update = useUpdateFulfillment();
  useEffect(() => setForm(record), [record]);
  const dirty = JSON.stringify(form) !== JSON.stringify(record);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Card>
      <CardHeader
        title={<span className="inline-flex items-center gap-2">{isDelivery ? <Truck className="h-4 w-4 text-slate-400" /> : <Wrench className="h-4 w-4 text-slate-400" />}{isDelivery ? 'Delivery' : 'Installation'}</span>}
        action={<StatusBadge status={record.status} />}
      />
      <div className="space-y-3 p-5">
        <Select label="Status" value={form.status} onChange={set('status')} options={statusOptions(isDelivery ? DELIVERY_STATUSES : INSTALLATION_STATUSES)} />
        <Input label="Scheduled for" type="datetime-local" value={toLocalInput(form.scheduledAt)} onChange={(e) => setForm((f) => ({ ...f, scheduledAt: e.target.value ? new Date(e.target.value).toISOString() : null }))} />
        {isDelivery ? (
          <Textarea label="Delivery address" rows={2} value={form.address || ''} onChange={set('address')} />
        ) : (
          <>
            <Input label="Technician" value={form.technician || ''} onChange={set('technician')} placeholder="Assigned technician" />
            <Textarea label="Installation notes" rows={2} value={form.notes || ''} onChange={set('notes')} />
          </>
        )}
        <div className="flex justify-end gap-2 pt-1">
          {dirty && <Button size="sm" variant="ghost" onClick={() => setForm(record)}>Reset</Button>}
          <Button size="sm" disabled={!dirty} loading={update.isPending} onClick={() => update.mutate({ id: sale.id, data: { [kind]: form } })}>Save</Button>
        </div>
      </div>
    </Card>
  );
}
