import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Bluetooth, Camera, CameraOff, Download, Keyboard, Minus, Plus, Printer, ScanLine, Search, ShoppingCart, Tags, Trash2, Usb, Wand2, X } from 'lucide-react';
import { productHooks, useBarcodeLookup, useGenerateBarcode, useSettings, useSerials } from '@/hooks/useData';
import { useMoney, useTaxRate } from '@/hooks/useLookups';
import { useBarcodeScanner } from '@/hooks/useBarcodeScanner';
import { useAuthStore, usePermission } from '@/store/authStore';
import { usePosStore } from '@/store/posStore';
import { Badge, Card, CardHeader, EmptyState, PageHeader, SearchInput, StatusBadge, Tabs } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { BarcodeSvg } from '@/components/common/BarcodeSvg';
import { Input, Select, Switch } from '@/components/forms/fields';
import { CameraScanner } from '@/components/pos/CameraScanner';
import { BARCODE_FORMATS, validateBarcodeValue } from '@/utils/barcode';
import { stockAt, totalStock } from '@/utils/pos';
import { cn, formatDateTime, formatNumber } from '@/utils/helpers';
import { printElement } from '@/utils/print';

export default function BarcodePage() {
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get('products') ? 'labels' : 'scan');
  return (
    <div className="space-y-4">
      <PageHeader title="Barcode management" description="Scan, look up, generate and print barcode labels. USB and Bluetooth scanners work as keyboard input — no setup needed." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'scan', label: 'Scan & lookup', icon: ScanLine },
          { value: 'labels', label: 'Print labels', icon: Tags },
          { value: 'generator', label: 'Barcode generator', icon: Wand2 },
        ]}
      />
      {tab === 'scan' && <ScanTab />}
      {tab === 'labels' && <LabelsTab initialIds={params.get('products')?.split(',').filter(Boolean) || []} />}
      {tab === 'generator' && <GeneratorTab />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
function ScanTab() {
  const money = useMoney();
  const navigate = useNavigate();
  const taxRate = useTaxRate();
  const canPos = usePermission('pos.use');
  const branchId = useAuthStore((s) => s.activeBranchId);
  const addToCart = usePosStore((s) => s.addProduct);
  const lookup = useBarcodeLookup();
  const [code, setCode] = useState('');
  const [result, setResult] = useState(undefined);
  const [log, setLog] = useState([]);
  const [camera, setCamera] = useState(false);
  const [listening, setListening] = useState(true);

  const run = async (raw, source = 'manual') => {
    const value = String(raw).trim();
    if (!value) return;
    const r = await lookup.mutateAsync(value);
    setResult(r ? { ...r, code: value } : { code: value, notFound: true });
    setLog((l) => [{ code: value, source, found: !!r, name: r?.product?.name, at: new Date().toISOString() }, ...l].slice(0, 25));
    if (!r) toast.error(`No product found for “${value}”`);
    setCode('');
  };
  useBarcodeScanner((c) => run(c, 'scanner'), { enabled: listening });

  const sendToPos = () => {
    const { product, variation, serial } = result;
    if (product.trackSerial && !serial) {
      toast.info('Serialized product — choose the unit in the POS');
      return navigate('/pos', { state: { scan: result.code } });
    }
    const res = addToCart({ product, variation, serial: serial ? { id: serial.id, serial: serial.serial, imei: serial.imei } : null, qty: 1, available: stockAt(product, branchId), taxRate: taxRate(product) });
    if (res.ok) toast.success(`${product.name} added to POS cart`, { action: { label: 'Open POS', onClick: () => navigate('/pos') } });
    else toast.error(res.error);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-6 lg:col-span-2">
        <Card>
          <CardHeader title="Barcode input" subtitle="Type, scan or use the camera" />
          <div className="space-y-4 p-5">
            <form onSubmit={(e) => { e.preventDefault(); run(code); }} className="flex gap-2">
              <div className="relative flex-1">
                <ScanLine className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Barcode, SKU, serial or IMEI" className="input pl-9 font-mono" data-scanner-input="true" autoFocus />
              </div>
              <Button type="submit" icon={Search} loading={lookup.isPending}>Look up</Button>
            </form>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <ScannerChip icon={Usb} label="USB scanner" on={listening} />
              <ScannerChip icon={Bluetooth} label="Bluetooth (HID)" on={listening} />
              <ScannerChip icon={Camera} label="Camera" on={camera} />
            </div>
            <Switch label="Listen for hardware scanners" description="Captures fast keyboard-wedge input anywhere on this page" checked={listening} onChange={setListening} />
            <Button variant={camera ? 'secondary' : 'outline'} className="w-full" icon={camera ? CameraOff : Camera} onClick={() => setCamera((c) => !c)}>{camera ? 'Stop camera' : 'Scan with camera'}</Button>
            {camera && <CameraScanner onScan={(c) => run(c, 'camera')} />}
          </div>
        </Card>
        <Card>
          <CardHeader title="Scan log" action={log.length > 0 && <Button size="xs" variant="ghost" onClick={() => setLog([])}>Clear</Button>} />
          {log.length ? (
            <ul className="scrollbar-thin max-h-64 divide-y overflow-y-auto text-sm">
              {log.map((l, i) => (
                <li key={i} className="flex items-center gap-3 px-5 py-2">
                  <Badge tone={l.found ? 'green' : 'red'}>{l.found ? 'Found' : 'Unknown'}</Badge>
                  <span className="min-w-0 flex-1 truncate"><span className="font-mono text-xs">{l.code}</span>{l.name && <span className="block truncate text-xs text-slate-500">{l.name}</span>}</span>
                  <span className="text-xs text-slate-400">{l.source}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-6 text-sm text-slate-500">Scanned codes will appear here.</p>
          )}
        </Card>
      </div>
      <Card className="lg:col-span-3">
        <CardHeader title="Lookup result" />
        {!result ? (
          <EmptyState icon={ScanLine} title="Waiting for a scan" description="Scan a product barcode, SKU, serial number or IMEI to see product and stock details." />
        ) : result.notFound ? (
          <EmptyState icon={X} title="No match" description={<>Nothing matches <span className="font-mono">{result.code}</span>. Assign this barcode to a product from the product form.</>} action={<Button size="sm" icon={Plus} onClick={() => navigate('/app/products/new')}>Create product</Button>} />
        ) : (
          <div className="space-y-5 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-lg font-semibold text-slate-900 dark:text-white">{result.product.name}{result.variation && <span className="text-slate-500"> — {result.variation.name}</span>}</p>
                <p className="font-mono text-sm text-slate-500">{result.product.sku}</p>
              </div>
              <Badge tone="indigo">Matched by {result.matchedBy}</Badge>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Metric label="Price" value={money(result.product.sellingPrice + (result.variation?.priceAdjustment || 0))} />
              <Metric label="Stock (this branch)" value={`${formatNumber(stockAt(result.product, branchId), 2)} ${result.product.unit}`} />
              <Metric label="Stock (all branches)" value={`${formatNumber(totalStock(result.product), 2)} ${result.product.unit}`} />
            </div>
            {result.serial && (
              <div className="rounded-lg border bg-slate-50 p-4 text-sm dark:bg-slate-800/50">
                <p className="font-medium">Serialized unit</p>
                <p className="mt-1 font-mono text-xs">Serial {result.serial.serial}{result.serial.imei && ` · IMEI ${result.serial.imei}`}</p>
                <div className="mt-2 flex gap-2"><StatusBadge status={result.serial.status} />{result.serial.warrantyExpiry && <Badge>Warranty until {formatDateTime(result.serial.warrantyExpiry).slice(0, 11)}</Badge>}</div>
              </div>
            )}
            <div className="flex justify-center rounded-lg border bg-white p-4"><BarcodeSvg value={result.product.barcode} format={/^\d{13}$/.test(result.product.barcode) ? 'EAN13' : 'CODE128'} height={50} /></div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => navigate(`/app/products/${result.product.id}`)}>View product</Button>
              {canPos && <Button icon={ShoppingCart} onClick={sendToPos} disabled={result.serial && result.serial.status !== 'in_stock'}>Add to POS cart</Button>}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

const ScannerChip = ({ icon: Icon, label, on }) => (
  <div className={cn('rounded-lg border px-2 py-2', on ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400' : 'text-slate-400')}>
    <Icon className="mx-auto mb-1 h-4 w-4" />
    {label}
    <span className="block text-[10px]">{on ? 'Listening' : 'Off'}</span>
  </div>
);
const Metric = ({ label, value }) => (
  <div className="rounded-lg border p-3">
    <p className="text-xs text-slate-500">{label}</p>
    <p className="mt-1 font-semibold">{value}</p>
  </div>
);

/* ------------------------------------------------------------------ */
function LabelsTab({ initialIds }) {
  const money = useMoney();
  const { data: products = [] } = productHooks.useList();
  const { data: settings } = useSettings();
  const update = productHooks.useUpdate({ success: 'Barcode assigned' });
  const gen = useGenerateBarcode();
  const [queue, setQueue] = useState([]); // { productId, copies }
  const [search, setSearch] = useState('');
  const [opts, setOpts] = useState(null);
  const seeded = useRef(false);

  useEffect(() => {
    if (settings && !opts) setOpts({ ...settings.barcode });
  }, [settings, opts]);
  useEffect(() => {
    if (!seeded.current && initialIds.length && products.length) {
      seeded.current = true;
      setQueue(initialIds.filter((id) => products.some((p) => p.id === id)).map((productId) => ({ productId, copies: 1 })));
    }
  }, [initialIds, products]);

  const map = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const matches = search.trim() ? products.filter((p) => p.status !== 'archived' && `${p.name} ${p.sku} ${p.barcode}`.toLowerCase().includes(search.toLowerCase())).slice(0, 8) : [];
  const add = (p) => {
    setQueue((q) => (q.some((x) => x.productId === p.id) ? q.map((x) => (x.productId === p.id ? { ...x, copies: x.copies + 1 } : x)) : [...q, { productId: p.id, copies: 1 }]));
    setSearch('');
  };
  const labels = queue.flatMap((q) => Array.from({ length: q.copies }, (_, i) => ({ key: `${q.productId}-${i}`, p: map[q.productId] }))).filter((l) => l.p);
  const o = opts || {};
  const fmtFor = (value) => (o.format === 'EAN13' && !/^\d{13}$/.test(value) ? 'CODE128' : o.format);

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <div className="space-y-6">
        <Card>
          <CardHeader title="Products to print" subtitle={`${labels.length} label(s)`} action={queue.length > 0 && <Button size="xs" variant="ghost" icon={Trash2} onClick={() => setQueue([])}>Clear</Button>} />
          <div className="space-y-3 p-5">
            <div className="relative">
              <SearchInput value={search} onChange={setSearch} placeholder="Add product by name, SKU or barcode" />
              {matches.length > 0 && (
                <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border bg-white shadow-lg dark:bg-slate-900">
                  {matches.map((p) => (
                    <button key={p.id} type="button" onClick={() => add(p)} className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
                      <span className="truncate">{p.name}</span>
                      <span className="font-mono text-xs text-slate-500">{p.sku}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {queue.length === 0 && <p className="py-4 text-center text-sm text-slate-500">Search above or select products in the product list and choose “Print labels”.</p>}
            {queue.map((q) => {
              const p = map[q.productId];
              if (!p) return null;
              return (
                <div key={q.productId} className="flex items-center gap-2 rounded-lg border p-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{p.name}</p>
                    {p.barcode ? <p className="font-mono text-xs text-slate-500">{p.barcode}</p> : (
                      <button type="button" className="text-xs font-medium text-brand-600 hover:underline" onClick={async () => update.mutate({ id: p.id, data: { ...p, barcode: await gen.mutateAsync('200') } })}>No barcode — generate</button>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => setQueue((qq) => qq.map((x) => (x.productId === q.productId ? { ...x, copies: Math.max(1, x.copies - 1) } : x)))} aria-label="Fewer"><Minus className="h-3.5 w-3.5" /></button>
                    <input type="number" min="1" max="200" value={q.copies} onChange={(e) => setQueue((qq) => qq.map((x) => (x.productId === q.productId ? { ...x, copies: Math.min(200, Math.max(1, Number(e.target.value) || 1)) } : x)))} className="input h-8 w-14 px-1 text-center" aria-label="Copies" />
                    <button type="button" className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => setQueue((qq) => qq.map((x) => (x.productId === q.productId ? { ...x, copies: x.copies + 1 } : x)))} aria-label="More"><Plus className="h-3.5 w-3.5" /></button>
                    <button type="button" className="rounded p-1 text-red-500 hover:bg-red-50" onClick={() => setQueue((qq) => qq.filter((x) => x.productId !== q.productId))} aria-label="Remove"><X className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
        {opts && (
          <Card>
            <CardHeader title="Label settings" subtitle="Defaults come from Settings → Barcode" />
            <div className="grid grid-cols-2 gap-4 p-5">
              <Select label="Format" className="col-span-2" value={o.format} onChange={(e) => setOpts({ ...o, format: e.target.value })} options={BARCODE_FORMATS} />
              <Input label="Bar width" type="number" min="1" max="4" value={o.width} onChange={(e) => setOpts({ ...o, width: Number(e.target.value) })} />
              <Input label="Bar height" type="number" min="20" max="150" value={o.height} onChange={(e) => setOpts({ ...o, height: Number(e.target.value) })} />
              <Input label="Labels per row" type="number" min="1" max="6" value={o.columns} onChange={(e) => setOpts({ ...o, columns: Math.min(6, Math.max(1, Number(e.target.value) || 1)) })} />
              <Input label="Font size" type="number" min="8" max="24" value={o.fontSize} onChange={(e) => setOpts({ ...o, fontSize: Number(e.target.value) })} />
              <Switch className="col-span-2" label="Show product name" checked={o.showName} onChange={(v) => setOpts({ ...o, showName: v })} />
              <Switch className="col-span-2" label="Show price" checked={o.showPrice} onChange={(v) => setOpts({ ...o, showPrice: v })} />
              <Switch className="col-span-2" label="Show code under bars" checked={o.displayValue} onChange={(v) => setOpts({ ...o, displayValue: v })} />
            </div>
          </Card>
        )}
      </div>
      <Card className="xl:col-span-2">
        <CardHeader title="Preview" action={<Button icon={Printer} disabled={!labels.length} onClick={() => printElement('label-sheet', 'Barcode labels', { heading: false, pageCss: '@page { margin: 8mm; } .label { break-inside: avoid; }' })}>Print {labels.length || ''} labels</Button>} />
        {labels.length ? (
          <div className="bg-slate-100 p-5 dark:bg-slate-950">
            <div id="label-sheet">
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${o.columns || 3}, minmax(0, 1fr))`, gap: '8px' }}>
                {labels.map(({ key, p }) => (
                  <div key={key} className="label" style={{ background: '#fff', border: '1px dashed #cbd5e1', borderRadius: 6, padding: 8, textAlign: 'center', color: '#0f172a', overflow: 'hidden' }}>
                    {o.showName && <div style={{ fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>}
                    {p.barcode ? <BarcodeSvg value={p.barcode} format={fmtFor(p.barcode)} width={o.width} height={o.height} displayValue={o.displayValue} fontSize={o.fontSize} margin={4} /> : <div style={{ fontSize: 11, color: '#dc2626', padding: 12 }}>No barcode</div>}
                    {o.showPrice && <div style={{ fontSize: 13, fontWeight: 700 }}>{money(p.sellingPrice)}</div>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <EmptyState icon={Tags} title="No labels yet" description="Add products on the left to preview the label sheet." />
        )}
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
function GeneratorTab() {
  const gen = useGenerateBarcode();
  const [value, setValue] = useState('RETAILPRO-0001');
  const [format, setFormat] = useState('CODE128');
  const [height, setHeight] = useState(80);
  const err = validateBarcodeValue(value, format);
  const wrap = useRef(null);

  const download = (type) => {
    const svg = wrap.current?.querySelector('svg');
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    if (type === 'svg') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
      a.download = `barcode-${value}.svg`;
      a.click();
      return;
    }
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width * 2;
      c.height = img.height * 2;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const a = document.createElement('a');
      a.href = c.toDataURL('image/png');
      a.download = `barcode-${value}.png`;
      a.click();
    };
    img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(xml)))}`;
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Generate a barcode" />
        <div className="space-y-4 p-5">
          <Select label="Format" value={format} onChange={(e) => setFormat(e.target.value)} options={BARCODE_FORMATS} />
          <div className="flex items-end gap-2">
            <Input label="Value" className="flex-1" value={value} onChange={(e) => setValue(e.target.value)} error={err} inputClassName="font-mono" />
            <Button variant="secondary" icon={Wand2} onClick={async () => { setFormat('EAN13'); setValue(await gen.mutateAsync('200')); }}>Unique EAN-13</Button>
          </div>
          <Input label="Height (px)" type="number" min="30" max="200" value={height} onChange={(e) => setHeight(Number(e.target.value))} />
          <p className="flex items-center gap-2 text-xs text-slate-500"><Keyboard className="h-3.5 w-3.5" /> Generated EAN-13 codes use the in-store 200–299 prefix and are checked against existing products.</p>
        </div>
      </Card>
      <Card>
        <CardHeader title="Preview" action={<div className="flex gap-2"><Button size="sm" variant="secondary" icon={Download} disabled={!!err} onClick={() => download('svg')}>SVG</Button><Button size="sm" variant="secondary" icon={Download} disabled={!!err} onClick={() => download('png')}>PNG</Button><Button size="sm" icon={Printer} disabled={!!err} onClick={() => printElement('gen-barcode', 'Barcode', { heading: false })}>Print</Button></div>} />
        <div id="gen-barcode" ref={wrap} className="flex min-h-[200px] items-center justify-center bg-white p-6">
          {err ? <p className="text-sm text-red-600">{err}</p> : <BarcodeSvg value={value} format={format} height={height} width={2} />}
        </div>
      </Card>
    </div>
  );
}
