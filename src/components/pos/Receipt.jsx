import { BarcodeSvg } from '@/components/common/BarcodeSvg';
import { formatDateTime, formatMoney, formatNumber } from '@/utils/helpers';
import { PAYMENT_METHOD_LABEL } from '@/utils/constants';

/**
 * Printable receipt / invoice.
 * variant 'thermal' → narrow 58/80mm roll; 'a4' → full invoice layout.
 * Wrap in .print-area (done here) so window.print() prints only this block.
 */
export function Receipt({ sale, business, branch, settings, variant = 'thermal' }) {
  if (!sale) return null;
  const money = (v) => formatMoney(v, sale.currency || business?.currency || 'USD');
  const r = settings?.receipt || {};
  const inv = settings?.invoice || {};
  const taxName = settings?.tax?.taxName || business?.taxName || 'Tax';
  const width = variant === 'thermal' ? (r.paperWidth === '58mm' ? 'max-w-[240px]' : 'max-w-[320px]') : 'max-w-3xl';
  const addr = business?.address;

  return (
    <div className={`print-area mx-auto w-full ${width} bg-white p-5 font-mono text-[12px] leading-relaxed text-slate-900 ${variant === 'a4' ? 'font-sans text-sm' : ''}`}>
      <div className="text-center">
        {r.showLogo !== false && business?.logo && <img src={business.logo} alt="" className="mx-auto mb-2 h-12 object-contain" />}
        <p className="text-base font-bold">{r.header || business?.name}</p>
        {branch && <p>{branch.name}{branch.address ? ` · ${branch.address}` : ''}</p>}
        {!branch && addr && <p>{[addr.street, addr.city].filter(Boolean).join(', ')}</p>}
        {business?.phone && <p>Tel: {business.phone}</p>}
        {business?.taxNumber && <p>Tax No: {business.taxNumber}</p>}
      </div>

      <div className="my-3 border-t border-dashed border-slate-400" />
      <div className="space-y-0.5">
        <Row l={variant === 'a4' ? 'Invoice' : 'Receipt'} r={sale.invoiceNo} bold />
        <Row l="Date" r={formatDateTime(sale.createdAt)} />
        {r.showCashier !== false && <Row l="Cashier" r={sale.cashierName} />}
        <Row l="Customer" r={sale.customerName} />
      </div>
      <div className="my-3 border-t border-dashed border-slate-400" />

      <table className="w-full">
        <thead>
          <tr className="text-left">
            <th className="pb-1 font-semibold">Item</th>
            <th className="pb-1 text-right font-semibold">Qty</th>
            <th className="pb-1 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody className="align-top">
          {sale.items.map((i, idx) => (
            <tr key={idx}>
              <td className="py-0.5 pr-2">
                <div>{i.name}</div>
                <div className="text-[11px] text-slate-500">@ {money(i.price)}</div>
                {i.serials?.map((s) => (
                  <div key={s.id} className="text-[11px] text-slate-500">S/N {s.serial}{s.imei ? ` · IMEI ${s.imei}` : ''}</div>
                ))}
              </td>
              <td className="py-0.5 pl-2 text-right whitespace-nowrap">{formatNumber(i.qty, 3)}{['kg', 'g', 'l'].includes(i.unit) ? ` ${i.unit}` : ''}</td>
              <td className="py-0.5 pl-3 text-right whitespace-nowrap">{money(i.price * i.qty)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="my-3 border-t border-dashed border-slate-400" />
      <div className="space-y-0.5">
        <Row l="Subtotal" r={money(sale.subtotal)} />
        {sale.discountTotal > 0 && <Row l={`Discount${sale.discountType === 'percent' ? ` (${sale.discountValue}%)` : ''}`} r={`-${money(sale.discountTotal)}`} />}
        {r.showTaxBreakdown !== false && sale.taxBreakdown?.length
          ? sale.taxBreakdown.filter((t) => t.amount > 0).map((t) => <Row key={t.rate} l={`${taxName} ${t.rate}%`} r={money(t.amount)} />)
          : <Row l={taxName} r={money(sale.taxTotal)} />}
        <Row l="TOTAL" r={money(sale.total)} bold big />
        {sale.payments?.map((p, i) => (
          <Row key={i} l={`Paid · ${PAYMENT_METHOD_LABEL[p.method] || p.method}`} r={money(p.amount)} />
        ))}
        {sale.change > 0 && <Row l="Change" r={money(sale.change)} />}
        {sale.amountDue > 0 && <Row l="Balance due" r={money(sale.amountDue)} bold />}
        {sale.refundedTotal > 0 && <Row l="Refunded" r={`-${money(sale.refundedTotal)}`} />}
      </div>

      {(r.footer || inv.terms) && <div className="my-3 border-t border-dashed border-slate-400" />}
      <div className="text-center">
        {r.footer && <p>{r.footer}</p>}
        {variant === 'a4' && inv.terms && <p className="mt-2 text-[11px] text-slate-500">{inv.terms}</p>}
        {r.showBarcode !== false && (
          <div className="mt-3 flex justify-center">
            <BarcodeSvg value={sale.invoiceNo} height={36} width={1.4} fontSize={11} />
          </div>
        )}
      </div>
    </div>
  );
}

const Row = ({ l, r, bold, big }) => (
  <div className={`flex justify-between gap-3 ${bold ? 'font-bold' : ''} ${big ? 'text-sm' : ''}`}>
    <span>{l}</span>
    <span className="text-right">{r}</span>
  </div>
);
