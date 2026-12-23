import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Ban, HandCoins, PackageCheck, Pencil, Printer, Send, Trash2, Building2, CalendarDays } from 'lucide-react';
import { Card, CardHeader, ErrorState, InfoList, PageHeader, PageSkeleton, StatusBadge } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { PaymentModal } from '@/components/modals/PaymentModal';
import { confirm } from '@/components/modals/ConfirmDialog';
import { productHooks, usePurchase, usePurchasePayment, useRemovePurchase, useSetPurchaseStatus } from '@/hooks/useData';
import { useLookups, useMoney } from '@/hooks/useLookups';
import { useAuthStore, usePermission } from '@/store/authStore';
import { PAYMENT_METHOD_LABEL } from '@/utils/constants';
import { cn, formatDate, formatDateTime, formatNumber, round2 } from '@/utils/helpers';
import { printElement } from '@/utils/print';
import { ReceiveStockModal } from './ReceiveStockModal';
import { PURCHASE_STATUSES } from './PurchaseListPage';

export default function PurchaseDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const money = useMoney();
  const business = useAuthStore((s) => s.business);
  const canManage = usePermission('purchases.manage');
  const { branchMap } = useLookups();
  const { data: po, isLoading, error, refetch } = usePurchase(id);
  const { data: products = [] } = productHooks.useList();
  const productMap = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const setStatus = useSetPurchaseStatus();
  const pay = usePurchasePayment({ onSuccess: () => setPayOpen(false) });
  const remove = useRemovePurchase({ onSuccess: () => navigate('/app/purchases') });

  useEffect(() => {
    if (!po) return;
    if (params.get('receive') === '1') {
      if (['ordered', 'partial'].includes(po.status)) setReceiveOpen(true);
      setParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [po?.id]);

  if (isLoading) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const branch = branchMap[po.branchId];
  const due = round2(Math.max(0, po.total - po.paidAmount));
  const ordered = po.items.reduce((a, i) => a + i.qty, 0);
  const received = po.items.reduce((a, i) => a + (i.receivedQty || 0), 0);
  const progress = ordered ? Math.min(100, Math.round((received / ordered) * 100)) : 0;
  const statusLabel = PURCHASE_STATUSES.find((s) => s.value === po.status)?.label;
  const canReceive = ['ordered', 'partial'].includes(po.status);
  const canCancel = ['draft', 'ordered'].includes(po.status) && !po.items.some((i) => i.receivedQty > 0);

  const changeStatus = async (status) => {
    const ok = await confirm(
      status === 'cancelled'
        ? { title: `Cancel ${po.poNumber}?`, message: 'The order will be cancelled and the supplier balance reversed.', confirmText: 'Cancel order', tone: 'danger' }
        : { title: `Place order ${po.poNumber}?`, message: 'The purchase total will be added to the supplier balance and the order can no longer be edited.', confirmText: 'Place order', tone: 'primary' },
    );
    if (ok) setStatus.mutate({ id: po.id, status });
  };
  const onDelete = async () => {
    const ok = await confirm({ title: `Delete ${po.poNumber}?`, message: 'This purchase order will be permanently removed.', confirmText: 'Delete', tone: 'danger' });
    if (ok) remove.mutate(po.id);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={<Link to="/app/purchases" className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Purchases</Link>}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {po.poNumber}
            <StatusBadge status={po.status} label={statusLabel} />
            <StatusBadge status={po.paymentStatus} />
          </span>
        }
        description={`Created ${formatDateTime(po.createdAt)}${po.createdBy ? ` by ${po.createdBy}` : ''}`}
        actions={
          <>
            <Button variant="secondary" icon={Printer} onClick={() => printElement('po-print-area', po.poNumber, { heading: false })}>Print PO</Button>
            {canManage && po.status === 'draft' && <Button variant="secondary" icon={Pencil} onClick={() => navigate(`/app/purchases/${po.id}/edit`)}>Edit</Button>}
            {canManage && po.status === 'draft' && <Button variant="secondary" icon={Send} onClick={() => changeStatus('ordered')}>Mark ordered</Button>}
            {canManage && canCancel && <Button variant="secondary" icon={Ban} onClick={() => changeStatus('cancelled')}>Cancel</Button>}
            {canManage && ['draft', 'cancelled'].includes(po.status) && <Button variant="danger" icon={Trash2} onClick={onDelete} loading={remove.isPending}>Delete</Button>}
            {canManage && due > 0 && po.status !== 'draft' && po.status !== 'cancelled' && <Button variant="secondary" icon={HandCoins} onClick={() => setPayOpen(true)}>Record payment</Button>}
            {canManage && canReceive && <Button variant="success" icon={PackageCheck} onClick={() => setReceiveOpen(true)}>Receive stock</Button>}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="overflow-hidden">
            <CardHeader
              title="Ordered items"
              subtitle={`${po.items.length} product(s)`}
              action={
                <div className="w-44">
                  <div className="flex justify-between text-xs text-slate-500"><span>Received</span><span>{progress}%</span></div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className={cn('h-full rounded-full', progress >= 100 ? 'bg-emerald-500' : 'bg-brand-600')} style={{ width: `${progress}%` }} />
                  </div>
                </div>
              }
            />
            <div className="scrollbar-thin overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead className="border-b bg-slate-50/80 dark:bg-slate-900/60">
                  <tr>
                    <th className="th">Product</th>
                    <th className="th text-right">Ordered</th>
                    <th className="th text-right">Received</th>
                    <th className="th text-right">Unit cost</th>
                    <th className="th text-right">Line total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {po.items.map((i) => (
                    <tr key={i.productId}>
                      <td className="td">
                        <Link to={`/app/products/${i.productId}`} className="font-medium text-slate-900 hover:text-brand-600 dark:text-white">{i.name}</Link>
                        <p className="font-mono text-xs text-slate-500">{i.sku}</p>
                      </td>
                      <td className="td text-right tabular-nums">{formatNumber(i.qty, 3)} <span className="text-xs text-slate-500">{i.unit}</span></td>
                      <td className={cn('td text-right tabular-nums', (i.receivedQty || 0) >= i.qty ? 'text-emerald-600' : (i.receivedQty || 0) > 0 ? 'text-amber-600' : 'text-slate-500')}>{formatNumber(i.receivedQty || 0, 3)}</td>
                      <td className="td text-right tabular-nums">{money(i.cost)}</td>
                      <td className="td text-right font-medium tabular-nums">{money(i.qty * i.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="ml-auto max-w-sm space-y-1.5 border-t p-5 text-sm">
              <Line label="Subtotal" value={money(po.subtotal)} />
              <Line label={`Tax${po.taxRate ? ` (${po.taxRate}%)` : ''}`} value={money(po.tax || 0)} />
              <Line label="Shipping" value={money(po.shipping || 0)} />
              <Line label="Total" value={money(po.total)} strong />
              <Line label="Paid" value={money(po.paidAmount)} />
              <Line label="Balance payable" value={money(due)} danger={due > 0} />
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Order information" />
            <div className="p-5">
              <InfoList
                cols={1}
                items={[
                  { label: 'Supplier', value: <Link to={`/app/suppliers/${po.supplierId}`} className="inline-flex items-center gap-1 text-brand-600 hover:underline"><Building2 className="h-3.5 w-3.5" />{po.supplierName}</Link> },
                  { label: 'Receiving branch', value: branch?.name || '—' },
                  { label: 'Expected delivery', value: po.expectedDate ? <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5 text-slate-400" />{formatDate(po.expectedDate)}</span> : '—' },
                  { label: 'Received on', value: po.receivedAt ? formatDateTime(po.receivedAt) : '—' },
                  { label: 'Note', value: po.note || '—' },
                ]}
              />
            </div>
          </Card>
          <Card>
            <CardHeader title="Payments" />
            <ul className="divide-y text-sm dark:divide-slate-800">
              {po.payments?.length ? (
                po.payments.map((p, i) => (
                  <li key={i} className="flex items-center justify-between px-5 py-3">
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white">{PAYMENT_METHOD_LABEL[p.method] || p.method}</p>
                      <p className="text-xs text-slate-500">{p.paidAt ? formatDateTime(p.paidAt) : '—'}</p>
                    </div>
                    <span className="font-medium tabular-nums">{money(p.amount)}</span>
                  </li>
                ))
              ) : po.paidAmount > 0 ? (
                <li className="flex items-center justify-between px-5 py-3"><span className="text-slate-500">Paid to supplier</span><span className="font-medium tabular-nums">{money(po.paidAmount)}</span></li>
              ) : (
                <li className="px-5 py-4 text-slate-500">No payments recorded.</li>
              )}
            </ul>
          </Card>
        </div>
      </div>

      {/* Printable purchase order */}
      <div className="hidden">
        <div id="po-print-area">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 24 }}>
            <div>
              <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Purchase Order</h1>
              <p style={{ margin: '4px 0 0', fontSize: 13 }}>{po.poNumber} · {formatDate(po.createdAt)}</p>
              <p style={{ margin: '2px 0 0', fontSize: 13 }}>Status: {statusLabel}</p>
            </div>
            <div style={{ textAlign: 'right', fontSize: 13 }}>
              <p style={{ fontWeight: 600, margin: 0 }}>{business?.name}</p>
              {business?.phone && <p style={{ margin: 0 }}>{business.phone}</p>}
              {business?.email && <p style={{ margin: 0 }}>{business.email}</p>}
              {business?.taxNumber && <p style={{ margin: 0 }}>Tax No: {business.taxNumber}</p>}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 48, fontSize: 13, marginBottom: 20 }}>
            <div><b>Supplier</b><br />{po.supplierName}</div>
            <div><b>Deliver to</b><br />{branch?.name}{branch?.address ? <><br />{branch.address}</> : null}</div>
            <div><b>Expected</b><br />{po.expectedDate ? formatDate(po.expectedDate) : '—'}</div>
          </div>
          <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #0f172a', textAlign: 'left' }}>
                <th style={{ padding: 6 }}>#</th><th style={{ padding: 6 }}>Product</th><th style={{ padding: 6 }}>SKU</th>
                <th style={{ padding: 6, textAlign: 'right' }}>Qty</th><th style={{ padding: 6, textAlign: 'right' }}>Unit cost</th><th style={{ padding: 6, textAlign: 'right' }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {po.items.map((i, idx) => (
                <tr key={i.productId} style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: 6 }}>{idx + 1}</td><td style={{ padding: 6 }}>{i.name}</td><td style={{ padding: 6 }}>{i.sku}</td>
                  <td style={{ padding: 6, textAlign: 'right' }}>{formatNumber(i.qty, 3)} {i.unit}</td>
                  <td style={{ padding: 6, textAlign: 'right' }}>{money(i.cost)}</td>
                  <td style={{ padding: 6, textAlign: 'right' }}>{money(i.qty * i.cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ marginLeft: 'auto', width: 260, marginTop: 16, fontSize: 13 }}>
            {[['Subtotal', po.subtotal], ['Tax', po.tax || 0], ['Shipping', po.shipping || 0], ['Total', po.total], ['Paid', po.paidAmount], ['Balance', due]].map(([l, v]) => (
              <div key={l} style={{ display: 'flex', justifyContent: 'space-between', fontWeight: l === 'Total' ? 700 : 400, borderTop: l === 'Total' ? '1px solid #0f172a' : 'none', paddingTop: l === 'Total' ? 4 : 0 }}>
                <span>{l}</span><span>{money(v)}</span>
              </div>
            ))}
          </div>
          {po.note && <p style={{ marginTop: 24, fontSize: 12 }}><b>Note:</b> {po.note}</p>}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 64, fontSize: 12 }}>
            <div style={{ borderTop: '1px solid #94a3b8', width: 200, paddingTop: 4 }}>Authorised by</div>
            <div style={{ borderTop: '1px solid #94a3b8', width: 200, paddingTop: 4 }}>Received by</div>
          </div>
        </div>
      </div>

      <ReceiveStockModal open={receiveOpen} onClose={() => setReceiveOpen(false)} purchase={po} productMap={productMap} />
      <PaymentModal open={payOpen} onClose={() => setPayOpen(false)} title="Pay supplier" description={`Payment against ${po.poNumber}`} max={due} money={money} withNote={false} loading={pay.isPending} onSubmit={(data) => pay.mutateAsync({ id: po.id, data: { amount: data.amount, method: data.method } })} />
    </div>
  );
}

function Line({ label, value, strong, danger }) {
  return (
    <div className={cn('flex justify-between gap-4', strong ? 'border-t pt-2 text-base font-semibold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300', danger && 'font-semibold text-red-600 dark:text-red-400')}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
