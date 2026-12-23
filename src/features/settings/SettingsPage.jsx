import { useSearchParams } from 'react-router-dom';
import { Barcode, Bell, Building2, Coins, FileText, MapPin, Palette, Percent, ReceiptText, Store, UserCog } from 'lucide-react';
import { ErrorState, PageHeader, Skeleton, Card } from '@/components/common/ui';
import { useCurrentBusiness, useSettings } from '@/hooks/useData';
import { useActiveBranch } from '@/hooks/useBranch';
import { useMoney } from '@/hooks/useLookups';
import { cn } from '@/utils/helpers';
import {
  BarcodeSection, BranchSection, BusinessProfileSection, CurrencySection, InvoiceSection, NotificationSection,
  ReceiptSection, StoreSection, TaxSection, ThemeSection, UserSection,
} from './sections';

const SECTIONS = [
  { value: 'business', label: 'Business Profile', icon: Building2, group: 'Business' },
  { value: 'store', label: 'Store Settings', icon: Store, group: 'Business' },
  { value: 'branches', label: 'Branch Settings', icon: MapPin, group: 'Business' },
  { value: 'currency', label: 'Currency', icon: Coins, group: 'Finance' },
  { value: 'tax', label: 'Tax', icon: Percent, group: 'Finance' },
  { value: 'invoice', label: 'Invoice', icon: FileText, group: 'Documents' },
  { value: 'receipt', label: 'Receipt', icon: ReceiptText, group: 'Documents' },
  { value: 'barcode', label: 'Barcode & Labels', icon: Barcode, group: 'Documents' },
  { value: 'user', label: 'User', icon: UserCog, group: 'Personal' },
  { value: 'notifications', label: 'Notifications', icon: Bell, group: 'Personal' },
  { value: 'theme', label: 'Theme', icon: Palette, group: 'Personal' },
];
const GROUPS = [...new Set(SECTIONS.map((s) => s.group))];

export default function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const section = SECTIONS.some((s) => s.value === params.get('section')) ? params.get('section') : 'business';
  const settingsQ = useSettings();
  const businessQ = useCurrentBusiness();
  const { branch } = useActiveBranch();
  const money = useMoney();

  const settings = settingsQ.data;
  const business = businessQ.data;
  const needsSettings = !['business', 'currency', 'branches', 'user', 'theme'].includes(section);
  const needsBusiness = ['business', 'currency', 'receipt'].includes(section);
  const loading = (needsSettings && settingsQ.isLoading) || (needsBusiness && businessQ.isLoading);
  const error = (needsSettings && settingsQ.error) || (needsBusiness && businessQ.error);

  const go = (value) => setParams({ section: value }, { replace: true });

  const render = () => {
    switch (section) {
      case 'business': return <BusinessProfileSection business={business} />;
      case 'store': return <StoreSection settings={settings} />;
      case 'branches': return <BranchSection />;
      case 'currency': return <CurrencySection business={business} />;
      case 'tax': return <TaxSection settings={settings} money={money} />;
      case 'invoice': return <InvoiceSection settings={settings} />;
      case 'receipt': return <ReceiptSection settings={settings} business={business} />;
      case 'barcode': return <BarcodeSection settings={settings} money={money} />;
      case 'user': return <UserSection branchName={branch?.name} />;
      case 'notifications': return <NotificationSection settings={settings} />;
      case 'theme': return <ThemeSection />;
      default: return null;
    }
  };

  return (
    <div>
      <PageHeader title="Settings" description="Configure your business, checkout, documents and personal preferences." />
      <div className="grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        {/* Mobile: select; desktop: vertical nav */}
        <select value={section} onChange={(e) => go(e.target.value)} className="input lg:hidden" aria-label="Settings section">
          {GROUPS.map((g) => (
            <optgroup key={g} label={g}>
              {SECTIONS.filter((s) => s.group === g).map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <nav className="hidden lg:block" aria-label="Settings sections">
          <div className="sticky top-20 space-y-5">
            {GROUPS.map((g) => (
              <div key={g}>
                <p className="mb-1.5 px-3 text-xs font-semibold tracking-wide text-slate-400 uppercase">{g}</p>
                <ul className="space-y-0.5">
                  {SECTIONS.filter((s) => s.group === g).map((s) => (
                    <li key={s.value}>
                      <button
                        type="button"
                        onClick={() => go(s.value)}
                        aria-current={section === s.value ? 'page' : undefined}
                        className={cn(
                          'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                          section === s.value ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-200' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white',
                        )}
                      >
                        <s.icon className="h-4 w-4" /> {s.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </nav>
        <div className="min-w-0">
          {error ? (
            <Card><ErrorState error={error} onRetry={() => { settingsQ.refetch(); businessQ.refetch(); }} /></Card>
          ) : loading ? (
            <Card className="space-y-4 p-5">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-24 w-full" />
            </Card>
          ) : (
            <div key={section}>{render()}</div>
          )}
        </div>
      </div>
    </div>
  );
}
