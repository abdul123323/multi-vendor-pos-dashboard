import { useMemo, useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, ChevronDown, KeyRound, LogOut, Menu, Moon, Search, Sun, User, Store, AlertTriangle, Info, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useUiStore } from '@/store/uiStore';
import { useAuthStore, getUserPermissions } from '@/store/authStore';
import { useNotifications, branchHooks } from '@/hooks/useData';
import { authService } from '@/services/authService';
import { tokenStorage } from '@/api/tokenStorage';
import { ROLE_LABELS } from '@/utils/constants';
import { cn, formatDate } from '@/utils/helpers';
import { Avatar } from '../common/ui';
import { Dropdown } from '../common/Dropdown';

export function useLogout() {
  const logout = useAuthStore((s) => s.logout);
  const qc = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await authService.logout().catch(() => {});
    tokenStorage.clear();
    logout();
    qc.clear();
    navigate('/login', { replace: true });
    toast.success('Signed out');
  };
}

function GlobalSearch({ nav }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const ref = useRef(null);
  const user = useAuthStore((s) => s.user);
  const perms = getUserPermissions(user);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        ref.current?.querySelector('input')?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    const pages = nav
      .flatMap((sec) => sec.items)
      .filter((i) => (!i.perm || perms.includes('*') || perms.includes(i.perm)) && i.label.toLowerCase().includes(s))
      .map((i) => ({ group: 'Pages', label: i.label, to: i.to }));
    // Search data already cached by React Query (no extra requests)
    const products = (qc.getQueryData(['products', 'list']) || [])
      .filter((p) => p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s) || p.barcode?.includes(s))
      .slice(0, 5)
      .map((p) => ({ group: 'Products', label: p.name, sub: p.sku, to: `/app/products/${p.id}` }));
    const customers = (qc.getQueryData(['customers', 'list']) || [])
      .filter((c) => c.name.toLowerCase().includes(s) || c.phone?.includes(s))
      .slice(0, 4)
      .map((c) => ({ group: 'Customers', label: c.name, sub: c.phone, to: `/app/customers/${c.id}` }));
    const sales = (qc.getQueryData(['sales', 'list']) || [])
      .filter((x) => x.invoiceNo.toLowerCase().includes(s))
      .slice(0, 4)
      .map((x) => ({ group: 'Invoices', label: x.invoiceNo, sub: x.customerName, to: `/app/sales/${x.id}` }));
    const businesses = (qc.getQueryData(['businesses', 'list']) || [])
      .filter((b) => b.name.toLowerCase().includes(s))
      .slice(0, 5)
      .map((b) => ({ group: 'Businesses', label: b.name, sub: b.email, to: `/admin/businesses/${b.id}` }));
    return [...pages, ...products, ...customers, ...sales, ...businesses].slice(0, 14);
  }, [q, qc, nav, perms]);

  const go = (to) => {
    setOpen(false);
    setQ('');
    navigate(to);
  };

  return (
    <div ref={ref} className="relative hidden w-full max-w-md md:block">
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => e.key === 'Enter' && results[0] && go(results[0].to)}
        placeholder="Search pages, products, customers, invoices…"
        className="input h-9 border-slate-200 bg-slate-50 pr-14 pl-9 dark:bg-slate-800/60"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border bg-white px-1.5 text-[10px] font-medium text-slate-400 dark:bg-slate-900">Ctrl K</kbd>
      {open && q && (
        <div className="animate-in absolute top-11 left-0 z-40 w-full overflow-hidden rounded-lg border bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
          {results.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-slate-500">No results for “{q}”</div>
          ) : (
            <ul className="max-h-96 overflow-y-auto py-1">
              {results.map((r, i) => (
                <li key={i}>
                  {(i === 0 || results[i - 1].group !== r.group) && <div className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">{r.group}</div>}
                  <button type="button" onMouseDown={() => go(r.to)} className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
                    <span className="truncate text-slate-800 dark:text-slate-100">{r.label}</span>
                    {r.sub && <span className="shrink-0 text-xs text-slate-400">{r.sub}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const { data = [] } = useNotifications();
  const { readNotifications, markNotificationsRead } = useUiStore();
  const navigate = useNavigate();
  const unread = data.filter((n) => !readNotifications.includes(n.id));
  const icon = { danger: AlertTriangle, warning: AlertTriangle, info: Info };
  const color = { danger: 'text-red-500 bg-red-50 dark:bg-red-500/10', warning: 'text-amber-500 bg-amber-50 dark:bg-amber-500/10', info: 'text-sky-500 bg-sky-50 dark:bg-sky-500/10' };

  return (
    <Dropdown
      width="w-[22rem]"
      trigger={
        <button className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white" aria-label="Notifications">
          <Bell className="h-5 w-5" />
          {unread.length > 0 && <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">{unread.length > 9 ? '9+' : unread.length}</span>}
        </button>
      }
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between border-b px-4 py-2.5">
            <span className="text-sm font-semibold">Notifications</span>
            {unread.length > 0 && (
              <button onClick={() => markNotificationsRead(data.map((n) => n.id))} className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {data.length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-500">You're all caught up</li>}
            {data.map((n) => {
              const Icon = icon[n.type] || Info;
              const isUnread = !readNotifications.includes(n.id);
              return (
                <li key={n.id}>
                  <button
                    onClick={() => {
                      markNotificationsRead([n.id]);
                      close();
                      navigate(n.link);
                    }}
                    className={cn('flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60', isUnread && 'bg-brand-50/40 dark:bg-brand-500/5')}
                  >
                    <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full', color[n.type])}>
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">{n.title}</span>
                      <span className="block truncate text-xs text-slate-500">{n.message}</span>
                    </span>
                    {isUnread && <span className="mt-1.5 ml-auto h-2 w-2 shrink-0 rounded-full bg-brand-600" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Dropdown>
  );
}

export function BranchSwitcher({ compact = false }) {
  const user = useAuthStore((s) => s.user);
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  const setActiveBranch = useAuthStore((s) => s.setActiveBranch);
  const { data: branches = [] } = branchHooks.useList({ enabled: !!user?.businessId });
  const active = branches.filter((b) => b.status === 'active');
  // Branch-bound staff are locked to their branch
  const locked = !!user?.branchId && ['cashier', 'branch_manager'].includes(user.role);

  useEffect(() => {
    if (!active.length) return;
    if (!activeBranchId || !active.some((b) => b.id === activeBranchId)) setActiveBranch(user?.branchId || active.find((b) => b.isMain)?.id || active[0].id);
  }, [active, activeBranchId, setActiveBranch, user?.branchId]);

  const current = active.find((b) => b.id === activeBranchId);
  if (!active.length) return null;
  return (
    <div className="flex items-center gap-2">
      <Store className="h-4 w-4 shrink-0 text-slate-400" />
      <select
        value={activeBranchId || ''}
        disabled={locked}
        onChange={(e) => {
          setActiveBranch(e.target.value);
          toast.success(`Switched to ${active.find((b) => b.id === e.target.value)?.name}`);
        }}
        className={cn('input h-9 w-auto max-w-[190px] py-0 pr-8 text-sm font-medium', compact && 'h-8')}
        title={locked ? 'You are assigned to this branch' : 'Active branch'}
        aria-label="Active branch"
      >
        {active.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
      {!current && <span className="text-xs text-amber-600">Select branch</span>}
    </div>
  );
}

export function ProfileMenu({ profilePath }) {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const navigate = useNavigate();
  return (
    <Dropdown
      width="w-60"
      trigger={(open) => (
        <button className="flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Account menu">
          <Avatar name={user?.name} src={user?.avatar} size="sm" />
          <div className="hidden text-left leading-tight xl:block">
            <div className="max-w-[140px] truncate text-sm font-medium text-slate-800 dark:text-slate-100">{user?.name}</div>
            <div className="text-xs text-slate-500">{ROLE_LABELS[user?.role]}</div>
          </div>
          <ChevronDown className={cn('hidden h-4 w-4 text-slate-400 transition xl:block', open && 'rotate-180')} />
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="border-b px-4 py-3">
            <div className="truncate text-sm font-semibold">{user?.name}</div>
            <div className="truncate text-xs text-slate-500">{user?.email}</div>
          </div>
          {[
            { label: 'My profile', icon: User, to: profilePath },
            { label: 'Change password', icon: KeyRound, to: `${profilePath}?tab=password` },
          ].map((i) => (
            <button key={i.label} onClick={() => { close(); navigate(i.to); }} className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800">
              <i.icon className="h-4 w-4 opacity-70" /> {i.label}
            </button>
          ))}
          <div className="my-1 border-t" />
          <button onClick={() => { close(); logout(); }} className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      )}
    </Dropdown>
  );
}

export function ThemeToggle() {
  const { theme, toggleTheme } = useUiStore();
  return (
    <button onClick={toggleTheme} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white" aria-label="Toggle theme" title="Toggle light / dark mode">
      {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

export function Navbar({ nav, profilePath, showBranch = false }) {
  const setMobileSidebar = useUiStore((s) => s.setMobileSidebar);
  return (
    <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-white/90 px-4 backdrop-blur sm:px-6 dark:bg-slate-900/90">
      <button onClick={() => setMobileSidebar(true)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800" aria-label="Open menu">
        <Menu className="h-5 w-5" />
      </button>
      <GlobalSearch nav={nav} />
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        {showBranch && (
          <div className="hidden sm:block">
            <BranchSwitcher />
          </div>
        )}
        <ThemeToggle />
        <Notifications />
        <div className="mx-1 hidden h-6 w-px bg-slate-200 sm:block dark:bg-slate-700" />
        <ProfileMenu profilePath={profilePath} />
      </div>
    </header>
  );
}

export const TodayLabel = () => <span>{formatDate(new Date(), 'EEEE, dd MMM yyyy')}</span>;
export { Link };
