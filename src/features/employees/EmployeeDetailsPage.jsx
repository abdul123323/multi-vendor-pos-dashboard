import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Receipt, RotateCcw, Save, ShieldCheck, User, Wallet } from 'lucide-react';
import { Avatar, Badge, Card, CardHeader, ErrorState, InfoList, PageHeader, PageSkeleton, StatCard, StatusBadge, Tabs } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { Checkbox } from '@/components/forms/fields';
import { EntityFormModal } from '@/components/forms/EntityFormModal';
import { employeeHooks, useUpdatePermissions } from '@/hooks/useData';
import { useLookups, useMoney } from '@/hooks/useLookups';
import { useAuthStore } from '@/store/authStore';
import { PERMISSIONS, ROLE_LABELS, ROLE_PERMISSIONS } from '@/utils/constants';
import { formatDate } from '@/utils/helpers';
import { employeeSchema, useEmployeeFields } from './EmployeesPage';

export default function EmployeeDetailsPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'overview';
  const money = useMoney();
  const { branchMap } = useLookups();
  const { data: e, isLoading, error, refetch } = employeeHooks.useGet(id);
  const [editOpen, setEditOpen] = useState(false);
  const update = employeeHooks.useUpdate({ onSuccess: () => setEditOpen(false) });
  const savePerms = useUpdatePermissions();
  const fields = useEmployeeFields();
  const me = useAuthStore((s) => s.user);
  const [perms, setPerms] = useState([]);

  const roleDefaults = useMemo(() => ROLE_PERMISSIONS[e?.role] || [], [e?.role]);
  useEffect(() => {
    if (e) setPerms(Array.isArray(e.permissions) ? e.permissions : roleDefaults);
  }, [e, roleDefaults]);

  const grouped = useMemo(() => PERMISSIONS.reduce((m, p) => ({ ...m, [p.module]: [...(m[p.module] || []), p] }), {}), []);

  if (isLoading) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const isCustom = Array.isArray(e.permissions);
  const dirty = JSON.stringify([...perms].sort()) !== JSON.stringify([...(isCustom ? e.permissions : roleDefaults)].sort());
  const isOwner = e.role === 'business_owner';

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={<Link to="/app/employees" className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Employees</Link>}
        title={e.name}
        description={`${ROLE_LABELS[e.role]} · joined ${formatDate(e.joinedAt)}`}
        actions={<Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>Edit employee</Button>}
      />
      <Tabs value={tab} onChange={(t) => setParams({ tab: t })} tabs={[{ value: 'overview', label: 'Overview', icon: User }, { value: 'permissions', label: 'Permissions', icon: ShieldCheck }]} />

      {tab === 'overview' ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card>
            <div className="flex flex-col items-center p-6 text-center">
              <Avatar name={e.name} src={e.avatar} size="xl" />
              <p className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">{e.name}</p>
              <p className="text-sm text-slate-500">{e.email}</p>
              <div className="mt-3 flex gap-2">
                <Badge tone="indigo">{ROLE_LABELS[e.role]}</Badge>
                <StatusBadge status={e.status} />
              </div>
            </div>
          </Card>
          <div className="space-y-6 lg:col-span-2">
            <div className="grid grid-cols-2 gap-4">
              <StatCard label="Sales processed" value={e.stats?.salesCount ?? 0} icon={Receipt} />
              <StatCard label="Sales value" value={money(e.stats?.salesTotal)} icon={Wallet} tone="green" />
            </div>
            <Card>
              <CardHeader title="Employment details" />
              <div className="p-5">
                <InfoList
                  items={[
                    { label: 'Phone', value: e.phone || '—' },
                    { label: 'Assigned branch', value: branchMap[e.branchId]?.name || 'All branches' },
                    { label: 'Role', value: ROLE_LABELS[e.role] },
                    { label: 'Permissions', value: isCustom ? `Custom (${e.permissions.length})` : `Role default (${roleDefaults.length})` },
                    { label: 'Joined', value: formatDate(e.joinedAt) },
                    { label: 'Last updated', value: formatDate(e.updatedAt) },
                  ]}
                />
              </div>
            </Card>
          </div>
        </div>
      ) : (
        <Card>
          <CardHeader
            title="Module permissions"
            subtitle={isOwner ? 'Business owners always have full access.' : isCustom ? 'This employee has custom permissions that override the role defaults.' : `Using ${ROLE_LABELS[e.role]} defaults. Any change saves a custom set.`}
            action={
              !isOwner && (
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" icon={RotateCcw} disabled={!isCustom || savePerms.isPending} onClick={() => savePerms.mutate({ id, permissions: null })}>
                    Reset to role default
                  </Button>
                  <Button size="sm" icon={Save} disabled={!dirty} loading={savePerms.isPending} onClick={() => savePerms.mutate({ id, permissions: perms })}>
                    Save permissions
                  </Button>
                </div>
              )
            }
          />
          <div className="grid gap-x-8 gap-y-6 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(grouped).map(([module, list]) => (
              <div key={module}>
                <p className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">{module}</p>
                <div className="space-y-2">
                  {list.map((p) => (
                    <Checkbox
                      key={p.key}
                      label={p.label}
                      description={p.key}
                      disabled={isOwner || e.id === me?.id}
                      checked={isOwner || perms.includes(p.key)}
                      onChange={(ev) => setPerms((cur) => (ev.target.checked ? [...cur, p.key] : cur.filter((k) => k !== p.key)))}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
          {e.id === me?.id && <p className="border-t px-5 py-3 text-xs text-amber-600">You cannot change your own permissions.</p>}
        </Card>
      )}

      <EntityFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit employee"
        schema={employeeSchema}
        fields={fields}
        defaultValues={{ ...e, branchId: e.branchId || '', password: '' }}
        onSubmit={({ id: _id, password, ...v }) => update.mutateAsync({ id, data: { ...v, branchId: v.branchId || null, ...(password ? { password } : {}) } })}
        loading={update.isPending}
      />
    </div>
  );
}
