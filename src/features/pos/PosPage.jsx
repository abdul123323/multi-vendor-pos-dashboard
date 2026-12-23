import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, Camera, CameraOff, PauseCircle, ScanBarcode, Search, ShoppingCart, LayoutGrid, Keyboard, X } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { BranchSwitcher, ProfileMenu, ThemeToggle } from '@/components/layout/Navbar';
import { confirm } from '@/components/modals/ConfirmDialog';
import { CameraScanner } from '@/components/pos/CameraScanner';
import { PosProductGrid } from '@/components/pos/PosProductGrid';
import { PosCart } from '@/components/pos/PosCart';
import { AddItemModal } from '@/components/pos/AddItemModal';
import { CheckoutModal } from '@/components/pos/CheckoutModal';
import { SaleCompleteModal } from '@/components/pos/SaleCompleteModal';
import { HeldCartsModal } from '@/components/pos/HeldCartsModal';
import { productHooks, useCreateSale, useCurrentBusiness, useSerials, useSettings } from '@/hooks/useData';
import { useCustomerOptions, useLookups, useMoney, useTaxRate } from '@/hooks/useLookups';
import { useActiveBranch } from '@/hooks/useBranch';
import { useBarcodeScanner } from '@/hooks/useBarcodeScanner';
import { useAuthStore, usePermission } from '@/store/authStore';
import { usePosStore } from '@/store/posStore';
import { calculateCart, isWeightUnit, stockAt } from '@/utils/pos';
import { resolveScan } from '@/utils/scan';
import { cn } from '@/utils/helpers';

/** Short beep for scan feedback (Web Audio; silently ignored if unavailable) */
function beep(ok = true) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    beep.ctx ||= new Ctx();
    const ctx = beep.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = ok ? 1250 : 320;
    g.gain.value = 0.06;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + (ok ? 0.08 : 0.22));
  } catch {
    /* audio not available */
  }
}

export default function PosPage() {
  const money = useMoney();
  const taxRateFor = useTaxRate();
  const { branchId, branch } = useActiveBranch();
  const { categories } = useLookups();
  const customerOptions = useCustomerOptions();
  const user = useAuthStore((s) => s.user);
  const authBusiness = useAuthStore((s) => s.business);
  const canDashboard = usePermission('dashboard.view');

  const { data: products = [], isLoading: productsLoading } = productHooks.useList();
  const { data: serials = [] } = useSerials();
  const { data: settings } = useSettings();
  const { data: business } = useCurrentBusiness();
  const createSale = useCreateSale();

  const cart = usePosStore();
  const pricesIncludeTax = !!settings?.tax?.pricesIncludeTax;
  const taxName = settings?.tax?.taxName || authBusiness?.taxName || 'Tax';

  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [category, setCategory] = useState('all');
  const [cameraOn, setCameraOn] = useState(false);
  const [addRequest, setAddRequest] = useState(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [heldOpen, setHeldOpen] = useState(false);
  const [completedSale, setCompletedSale] = useState(null);
  const [mobileView, setMobileView] = useState('products');
  const [lastScan, setLastScan] = useState(null);
  const searchRef = useRef(null);

  const productMap = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const activeProducts = useMemo(() => products.filter((p) => p.status === 'active'), [products]);
  const topCategories = useMemo(() => {
    const used = new Set(activeProducts.map((p) => p.categoryId));
    return categories.filter((c) => !c.parentId && used.has(c.id));
  }, [categories, activeProducts]);

  const inCart = useMemo(() => {
    const m = {};
    cart.items.forEach((i) => (m[i.productId] = (m[i.productId] || 0) + i.qty));
    return m;
  }, [cart.items]);

  const cartSerialIds = useMemo(() => new Set(cart.items.flatMap((i) => (i.serials || []).map((s) => s.id))), [cart.items]);
  const availableSerials = useCallback(
    (productId) => serials.filter((s) => s.productId === productId && s.branchId === branchId && s.status === 'in_stock' && !cartSerialIds.has(s.id)),
    [serials, branchId, cartSerialIds],
  );

  const visibleProducts = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return activeProducts.filter((p) => {
      if (category !== 'all' && p.categoryId !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        String(p.barcode || '').includes(q) ||
        p.variations?.some((v) => v.name.toLowerCase().includes(q) || v.sku?.toLowerCase().includes(q))
      );
    });
  }, [activeProducts, category, deferredSearch]);

  const totals = useMemo(() => calculateCart(cart.items, cart.discount, { pricesIncludeTax }), [cart.items, cart.discount, pricesIncludeTax]);

  // Lines whose quantity now exceeds branch stock (e.g. after a branch switch or another sale)
  const stockProblems = useMemo(() => {
    const problems = [];
    Object.entries(inCart).forEach(([pid, q]) => {
      const p = productMap[pid];
      if (!p) problems.push('A product in the cart no longer exists');
      else if (q > stockAt(p, branchId)) problems.push(`${p.name}: ${stockAt(p, branchId)} available, ${+q.toFixed(3)} in cart`);
    });
    cart.items.forEach((i) =>
      (i.serials || []).forEach((s) => {
        const live = serials.find((x) => x.id === s.id);
        if (live && (live.status !== 'in_stock' || live.branchId !== branchId)) problems.push(`Serial ${s.serial} is not available in this branch`);
      }),
    );
    return problems;
  }, [inCart, productMap, branchId, cart.items, serials]);

  // ---------------------------------------------------------------- adding
  const commitAdd = useCallback(
    ({ product, variation = null, serial = null, qty = 1 }) => {
      const res = cart.addProduct({ product, variation, serial, qty, available: stockAt(product, branchId), taxRate: taxRateFor(product) });
      if (!res.ok) {
        beep(false);
        toast.error(res.error);
        return false;
      }
      beep(true);
      setLastScan({ name: product.name + (variation ? ` — ${variation.name}` : ''), serial: serial?.serial, at: Date.now() });
      return true;
    },
    [cart, branchId, taxRateFor],
  );

  /** Decide whether a product can go straight in, or needs the options dialog */
  const requestAdd = useCallback(
    (product, { variation = null, serial = null } = {}) => {
      if (!branchId) return toast.error('Select a branch first');
      if (product.status !== 'active') return toast.error(`${product.name} is not active`);
      const available = stockAt(product, branchId) - (inCart[product.id] || 0);
      if (available <= 0) {
        beep(false);
        return toast.error(`${product.name} is out of stock in this branch`);
      }
      const needsVariation = product.variations?.length > 0 && !variation;
      const needsSerial = product.trackSerial && !serial;
      const weighted = isWeightUnit(product.unit);
      if (needsVariation || needsSerial || weighted) {
        return setAddRequest({ product, variation, serial, available: +available.toFixed(3), serials: availableSerials(product.id) });
      }
      return commitAdd({ product, variation, serial, qty: 1 });
    },
    [branchId, inCart, availableSerials, commitAdd],
  );

  /** Barcode / SKU / serial / IMEI entry point (scanner, camera, Enter in search) */
  const handleCode = useCallback(
    (raw, { source } = {}) => {
      const code = String(raw || '').trim();
      if (!code) return false;
      const match = resolveScan(code, products, serials);
      if (!match) {
        if (source) {
          beep(false);
          toast.error(`No product found for "${code}"`);
        }
        return false;
      }
      const { product, variation, serial } = match;
      if (serial) {
        if (serial.status !== 'in_stock') {
          beep(false);
          toast.error(`Serial ${serial.serial} is ${serial.status.replace(/_/g, ' ')}`);
          return true;
        }
        if (serial.branchId !== branchId) {
          beep(false);
          toast.error(`Serial ${serial.serial} belongs to another branch`);
          return true;
        }
        if (cartSerialIds.has(serial.id)) {
          beep(false);
          toast.error(`Serial ${serial.serial} is already in the cart`);
          return true;
        }
      }
      requestAdd(product, { variation, serial });
      return true;
    },
    [products, serials, branchId, cartSerialIds, requestAdd],
  );

  const blocking = !!addRequest || checkoutOpen || !!completedSale || heldOpen;
  useBarcodeScanner((code) => {
    handleCode(code, { source: 'scanner' });
    setSearch('');
  }, { enabled: !blocking });

  const onSearchKeyDown = (e) => {
    if (e.key !== 'Enter') return;
    // a hardware scanner already handled this Enter (useBarcodeScanner runs in the capture phase)
    if (e.nativeEvent.defaultPrevented) return setSearch('');
    e.preventDefault();
    const code = search.trim();
    if (!code) return;
    if (handleCode(code)) return setSearch('');
    if (visibleProducts.length === 1) {
      requestAdd(visibleProducts[0]);
      return setSearch('');
    }
    if (!visibleProducts.length) {
      beep(false);
      toast.error(`No product matches "${code}"`);
    }
  };

  // ---------------------------------------------------------------- cart actions
  const onQty = (key, qty) => {
    const line = cart.items.find((i) => i.key === key);
    const product = productMap[line?.productId];
    const res = cart.setQty(key, qty, product ? stockAt(product, branchId) : Infinity);
    if (!res.ok && res.error) toast.error(res.error);
  };

  const onClear = async () => {
    const ok = await confirm({ title: 'Clear cart?', message: 'All items, the discount and the selected customer will be removed.', confirmText: 'Clear cart', tone: 'danger' });
    if (ok) cart.clear();
  };

  const onHold = () => {
    const res = cart.holdCart(cart.customer?.name ? `${cart.customer.name}` : undefined);
    if (res.ok) toast.success('Cart held. Resume it from Held carts.');
    else toast.error(res.error);
  };

  const onResume = (id) => {
    const res = cart.resumeCart(id);
    if (res.ok) {
      setHeldOpen(false);
      toast.success('Cart resumed');
    } else if (res.error) toast.error(res.error);
  };

  const checkoutHint = !branchId
    ? 'Select a branch before checkout'
    : stockProblems[0]
      ? `Insufficient stock — ${stockProblems[0]}`
      : settings?.store?.requireCustomer && !cart.customer
        ? 'A customer is required for every sale (Store settings)'
        : '';
  const canCheckout = cart.items.length > 0 && !checkoutHint && totals.total > 0;

  const openCheckout = () => {
    if (!cart.items.length) return toast.error('Cart is empty');
    if (checkoutHint) return toast.error(checkoutHint);
    setCheckoutOpen(true);
  };

  const completeSale = async ({ payments }) => {
    try {
      const sale = await createSale.mutateAsync({
        branchId,
        customerId: cart.customer?.id || null,
        items: cart.items.map((i) => ({
          productId: i.productId, name: i.name, sku: i.sku, unit: i.unit, qty: i.qty, price: i.price,
          taxRate: i.taxRate, variation: i.variation, serials: (i.serials || []).map((s) => ({ id: s.id })),
        })),
        discount: cart.discount,
        payments,
        note: cart.note,
      });
      cart.clear();
      setCheckoutOpen(false);
      setCompletedSale(sale);
      setMobileView('products');
    } catch {
      /* error toast is shown by the global mutation handler; keep the dialog open */
    }
  };

  // ---------------------------------------------------------------- keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'F9' && !blocking) {
        e.preventDefault();
        openCheckout();
      } else if (e.key === 'F8' && !blocking) {
        e.preventDefault();
        onHold();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // keep the search box ready for the next scan
  useEffect(() => {
    if (!blocking && window.matchMedia('(min-width: 1024px)').matches) searchRef.current?.focus();
  }, [blocking]);

  const customerId = cart.customer?.id || '';
  const onCustomer = (id) => {
    const opt = customerOptions.find((c) => c.value === id);
    cart.setCustomer(id ? { id, name: opt?.label.split(' · ')[0] || 'Customer' } : null);
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-white px-3 sm:px-4 dark:border-slate-800 dark:bg-slate-900">
        {canDashboard ? (
          <Link to="/app" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800" aria-label="Back to dashboard" title="Back to dashboard">
            <ArrowLeft className="h-4.5 w-4.5" />
          </Link>
        ) : null}
        <div className="flex min-w-0 items-center gap-2">
          <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white sm:flex"><ScanBarcode className="h-4.5 w-4.5" /></div>
          <div className="hidden min-w-0 sm:block">
            <p className="truncate text-sm leading-tight font-semibold">{authBusiness?.name || 'RetailPro'} POS</p>
            <p className="truncate text-xs text-slate-500">Cashier: {user?.name}</p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <BranchSwitcher compact />
          <Button variant="secondary" size="sm" icon={PauseCircle} onClick={() => setHeldOpen(true)} className="relative">
            <span className="hidden md:inline">Held carts</span>
            {cart.heldCarts.length > 0 && (
              <span className="ml-0.5 rounded-full bg-amber-500 px-1.5 text-[11px] font-semibold text-white">{cart.heldCarts.length}</span>
            )}
          </Button>
          <ShortcutHelp />
          <ThemeToggle />
          {canDashboard && (
            <Link to="/app" className="hidden rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 lg:block dark:text-slate-300 dark:hover:bg-slate-800">Dashboard</Link>
          )}
          <ProfileMenu profilePath="/app/profile" />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* LEFT: catalog */}
        <section className={cn('min-w-0 flex-1 flex-col', mobileView === 'products' ? 'flex' : 'hidden lg:flex')}>
          <div className="space-y-3 border-b bg-white p-3 sm:p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref={searchRef}
                  data-scanner-input="true"
                  className="input h-11 pr-9 pl-9 text-base"
                  placeholder="Search name or SKU, or scan / type a barcode and press Enter  (F2)"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={onSearchKeyDown}
                  aria-label="Search products or enter barcode"
                  autoComplete="off"
                />
                {search && (
                  <button type="button" onClick={() => setSearch('')} className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600" aria-label="Clear search">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <Button variant={cameraOn ? 'primary' : 'secondary'} className="h-11" icon={cameraOn ? CameraOff : Camera} onClick={() => setCameraOn((v) => !v)} title="Camera scanner">
                <span className="hidden sm:inline">{cameraOn ? 'Stop camera' : 'Camera'}</span>
              </Button>
            </div>

            {cameraOn && (
              <div className="mx-auto max-w-md">
                <CameraScanner active={cameraOn && !blocking} onScan={(code) => handleCode(code, { source: 'camera' })} />
              </div>
            )}

            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5">
              <CatChip active={category === 'all'} onClick={() => setCategory('all')}>All ({activeProducts.length})</CatChip>
              {topCategories.map((c) => (
                <CatChip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>{c.name}</CatChip>
              ))}
            </div>

            {lastScan && Date.now() - lastScan.at < 8000 && (
              <p className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400" key={lastScan.at}>
                <ScanBarcode className="h-3.5 w-3.5" /> Added {lastScan.name}{lastScan.serial ? ` · S/N ${lastScan.serial}` : ''}
              </p>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-20 sm:p-4 lg:pb-4">
            <PosProductGrid products={visibleProducts} branchId={branchId} inCart={inCart} onSelect={requestAdd} money={money} loading={productsLoading} />
          </div>
        </section>

        {/* RIGHT: cart */}
        <aside className={cn('w-full shrink-0 flex-col border-l bg-white lg:flex lg:w-[400px] xl:w-[440px] dark:border-slate-800 dark:bg-slate-900', mobileView === 'cart' ? 'flex pb-16 lg:pb-0' : 'hidden')}>
          <div className="flex items-center justify-between border-b px-3 py-2.5 dark:border-slate-800">
            <h2 className="flex items-center gap-2 font-semibold"><ShoppingCart className="h-4 w-4" /> Current sale</h2>
            <span className="text-xs text-slate-500">{branch?.name}</span>
          </div>
          <div className="min-h-0 flex-1">
            <PosCart
              items={cart.items}
              totals={totals}
              discount={cart.discount}
              customerId={customerId}
              customerOptions={customerOptions}
              note={cart.note}
              money={money}
              taxName={taxName}
              pricesIncludeTax={pricesIncludeTax}
              onQty={onQty}
              onRemove={cart.removeItem}
              onRemoveSerial={cart.removeSerial}
              onDiscount={cart.setDiscount}
              onCustomer={onCustomer}
              onNote={cart.setNote}
              onClear={onClear}
              onHold={onHold}
              onCheckout={openCheckout}
              checkoutDisabled={!canCheckout}
              checkoutHint={checkoutHint}
            />
          </div>
        </aside>
      </div>

      {/* Mobile / small tablet switcher */}
      <div className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-2 gap-2 border-t bg-white p-2 lg:hidden dark:border-slate-800 dark:bg-slate-900">
        <Button variant={mobileView === 'products' ? 'primary' : 'secondary'} icon={LayoutGrid} onClick={() => setMobileView('products')}>Products</Button>
        <Button variant={mobileView === 'cart' ? 'primary' : 'secondary'} icon={ShoppingCart} onClick={() => setMobileView('cart')}>
          Cart · {money(totals.total)}
        </Button>
      </div>

      <AddItemModal
        request={addRequest}
        money={money}
        onClose={() => setAddRequest(null)}
        onConfirm={(payload) => commitAdd(payload) && setAddRequest(null)}
      />
      <CheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        total={totals.total}
        money={money}
        customerName={cart.customer?.name || 'Walk-in Customer'}
        hasCustomer={!!cart.customer}
        quickCash={settings?.store?.quickCashAmounts}
        defaultMethod={settings?.store?.defaultPaymentMethod}
        onConfirm={completeSale}
        loading={createSale.isPending}
      />
      <SaleCompleteModal
        sale={completedSale}
        onClose={() => setCompletedSale(null)}
        business={business || authBusiness}
        branch={branch}
        settings={settings}
        money={money}
      />
      <HeldCartsModal
        open={heldOpen}
        onClose={() => setHeldOpen(false)}
        heldCarts={cart.heldCarts}
        onResume={onResume}
        onDelete={cart.deleteHeld}
        money={money}
        pricesIncludeTax={pricesIncludeTax}
      />
    </div>
  );
}

const CatChip = ({ active, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      'shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition',
      active ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300',
    )}
  >
    {children}
  </button>
);

function ShortcutHelp() {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative hidden md:block">
      <Button variant="ghost" size="icon" icon={Keyboard} onClick={() => setOpen((v) => !v)} aria-label="Keyboard shortcuts" title="Keyboard shortcuts" />
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-64 rounded-xl border bg-white p-3 text-sm shadow-lg dark:border-slate-700 dark:bg-slate-900">
            <p className="mb-2 font-semibold">Keyboard shortcuts</p>
            {[['F2', 'Focus search / barcode'], ['Enter', 'Add scanned or typed code'], ['F8', 'Hold cart'], ['F9', 'Checkout'], ['Esc', 'Close dialog']].map(([k, l]) => (
              <div key={k} className="flex justify-between py-1 text-slate-600 dark:text-slate-300">
                <span>{l}</span>
                <kbd className="rounded border bg-slate-50 px-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-800">{k}</kbd>
              </div>
            ))}
            <p className="mt-2 text-xs text-slate-500">USB and Bluetooth scanners work anywhere on this screen.</p>
          </div>
        </>
      )}
    </div>
  );
}
