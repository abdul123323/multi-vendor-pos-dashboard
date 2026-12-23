import { NavLink } from 'react-router-dom';
import { ChevronsLeft, ChevronsRight, X } from 'lucide-react';
import { cn } from '@/utils/helpers';
import { useUiStore } from '@/store/uiStore';
import { useAuthStore, getUserPermissions } from '@/store/authStore';
import { BUSINESS_TYPE_LABEL } from '@/utils/constants';

export function Logo({ collapsed }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="currentColor" aria-hidden>
          <path d="M6 8h20v4H6zM6 14h14v4H6zM6 20h20v4H6z" />
        </svg>
      </div>
      {!collapsed && (
        <div className="leading-tight">
          <div className="text-[15px] font-semibold tracking-tight text-white">RetailPro</div>
          <div className="text-[10px] font-medium tracking-[0.18em] text-slate-400 uppercase">POS Suite</div>
        </div>
      )}
    </div>
  );
}

export function Sidebar({ nav, subtitle }) {
  const { sidebarCollapsed: collapsed, toggleSidebar, mobileSidebarOpen, setMobileSidebar } = useUiStore();
  const user = useAuthStore((s) => s.user);
  const business = useAuthStore((s) => s.business);
  const perms = getUserPermissions(user);
  const allowed = (perm) => !perm || perms.includes('*') || perms.includes(perm);

  const sections = nav.map((s) => ({ ...s, items: s.items.filter((i) => allowed(i.perm)) })).filter((s) => s.items.length);

  const content = (isMobile) => (
    <div className="flex h-full flex-col bg-sidebar">
      <div className={cn('flex h-16 shrink-0 items-center border-b border-white/5', collapsed && !isMobile ? 'justify-center px-2' : 'justify-between px-5')}>
        <Logo collapsed={collapsed && !isMobile} />
        {isMobile && (
          <button onClick={() => setMobileSidebar(false)} className="rounded-md p-1 text-slate-400 hover:text-white" aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {(!collapsed || isMobile) && (business || subtitle) && (
        <div className="mx-3 mt-4 rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2.5">
          <div className="truncate text-sm font-medium text-slate-100">{business?.name || subtitle}</div>
          <div className="truncate text-xs text-slate-400">{business ? BUSINESS_TYPE_LABEL[business.type] : 'Platform administration'}</div>
        </div>
      )}

      <nav className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {sections.map((s) => (
          <div key={s.section}>
            {(!collapsed || isMobile) && <div className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">{s.section}</div>}
            <ul className="space-y-0.5">
              {s.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    title={collapsed && !isMobile ? item.label : undefined}
                    onClick={() => isMobile && setMobileSidebar(false)}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        collapsed && !isMobile && 'justify-center px-0',
                        isActive ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-300 hover:bg-sidebar-hover hover:text-white',
                      )
                    }
                  >
                    <item.icon className="h-[18px] w-[18px] shrink-0" />
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                    {(!collapsed || isMobile) && item.highlight && <span className="ml-auto rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">LIVE</span>}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {!isMobile && (
        <button onClick={toggleSidebar} className="flex h-12 shrink-0 items-center justify-center gap-2 border-t border-white/5 text-xs font-medium text-slate-400 hover:text-white" aria-label="Toggle sidebar">
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> Collapse</>}
        </button>
      )}
    </div>
  );

  return (
    <>
      <aside className={cn('no-print fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-200 lg:block', collapsed ? 'w-[72px]' : 'w-64')}>{content(false)}</aside>
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => setMobileSidebar(false)} />
          <aside className="animate-in absolute inset-y-0 left-0 w-72">{content(true)}</aside>
        </div>
      )}
    </>
  );
}
