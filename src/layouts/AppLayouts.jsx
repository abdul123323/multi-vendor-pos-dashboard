import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar, Logo } from '@/components/layout/Sidebar';
import { Navbar } from '@/components/layout/Navbar';
import { PageSkeleton } from '@/components/common/ui';
import { useUiStore } from '@/store/uiStore';
import { adminNav, businessNav } from '@/routes/navigation';
import { cn } from '@/utils/helpers';
import { CheckCircle2 } from 'lucide-react';

function Shell({ nav, profilePath, showBranch, subtitle }) {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  return (
    <div className="min-h-screen">
      <Sidebar nav={nav} subtitle={subtitle} />
      <div className={cn('flex min-h-screen flex-col transition-[padding] duration-200', collapsed ? 'lg:pl-[72px]' : 'lg:pl-64')}>
        <Navbar nav={nav} profilePath={profilePath} showBranch={showBranch} />
        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6 lg:p-8">
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}

export const SuperAdminLayout = () => <Shell nav={adminNav} profilePath="/admin/profile" subtitle="RetailPro Platform" />;
export const BusinessLayout = () => <Shell nav={businessNav} profilePath="/app/profile" showBranch />;

export function PosLayout() {
  return (
    <div className="h-screen overflow-hidden bg-slate-100 dark:bg-slate-950">
      <Suspense fallback={<PageSkeleton />}>
        <Outlet />
      </Suspense>
    </div>
  );
}

export function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-12 text-white lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '44px 44px' }}
        />
        <Logo />
        <div className="relative max-w-md">
          <h2 className="text-3xl leading-tight font-semibold tracking-tight">One platform for every store, branch and checkout.</h2>
          <p className="mt-4 text-slate-400">Run electronics, grocery, appliance and general retail businesses from a single, unified point-of-sale and back-office system.</p>
          <ul className="mt-8 space-y-3 text-sm text-slate-300">
            {['Fast barcode-driven POS checkout', 'Serial, IMEI, batch & expiry tracking', 'Multi-branch inventory and transfers', 'Real-time sales, profit and stock reports'].map((t) => (
              <li key={t} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative text-xs text-slate-500">© {new Date().getFullYear()} RetailPro POS. All rights reserved.</div>
      </div>
      <div className="flex items-center justify-center bg-white px-4 py-10 sm:px-8 dark:bg-slate-950">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <div className="inline-flex rounded-xl bg-sidebar px-4 py-3">
              <Logo />
            </div>
          </div>
          <Suspense fallback={null}>
            <Outlet />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
