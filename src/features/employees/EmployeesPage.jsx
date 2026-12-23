import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { Eye, ShieldCheck, Users, UserCheck, UserX } from 'lucide-react';
import { CrudPage } from '@/components/tables/CrudPage';
import { Avatar, Badge, StatCard, StatusBadge } from '@/components/common/ui';
import { employeeHooks } from '@/hooks/useData';
import { useLookups } from '@/hooks/useLookups';
import { BUSINESS_ROLES, ROLE_LABELS } from '@/utils/constants';
import { formatDate } from '@/utils/helpers';
import { req, email, optPhone, status, STATUS_OPTIONS } from '@/utils/validation';

const ROLE_OPTIONS = BUSINESS_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }));

export const employeeSchema = z
  .object({ id: z.string().optional(), name: req('Name'), email, phone: optPhone, role: req('Role'), branchId: z.string().nullish(), status, password: z.string().optional() })
  .superRefine((v, ctx) => {
    if (!v.id && (!v.password || v.password.length < 6)) ctx.addIssue({ code: 'custom', path: ['password'], message: 'Password of at least 6 characters is required' });
    if (v.id && v.password && v.password.length < 6) ctx.addIssue({ code: 'custom', path: ['password'], message: 'At least 6 characters' });
    if (['cashier', 'branch_manager'].includes(v.role) && !v.branchId) ctx.addIssue({ code: 'custom', path: ['branchId'], message: 'Assign a branch for this role' });
  });

export const useEmployeeFields = () => {
  const { branchOptions } = useLookups();
  return [
    { name: 'name', label: 'Full name', required: true },
    { name: 'email', label: 'Email (login)', type: 'email', required: true },
    { name: 'phone', label: 'Phone' },
    { name: 'role', label: 'Role', type: 'select', options: ROLE_OPTIONS, required: true },
    { name: 'branchId', label: 'Assigned branch', type: 'select', options: branchOptions, placeholder: 'All branches', hint: 'Required for cashiers and branch managers' },
    { name: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS },
    { name: 'password', label: 'Password', type: 'password', hint: 'Leave blank to keep the current password', full: true },
  ];
};

export default function EmployeesPage() {
  const navigate = useNavigate();
  const { data = [] } = employeeHooks.useList();
  const { branchMap, branchOptions } = useLookups();
  const fields = useEmployeeFields();

  const columns = [
    {
      key: 'name',
      header: 'Employee',
      sortable: true,
      render: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.name} src={r.avatar} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900 dark:text-white">{r.name}</p>
            <p className="truncate text-xs text-slate-500">{r.email}</p>
          </div>
        </div>
      ),
    },
    { key: 'role', header: 'Role', sortable: true, render: (r) => <Badge tone="indigo">{ROLE_LABELS[r.role]}</Badge>, csv: (r) => ROLE_LABELS[r.role] },
    { key: 'branchId', header: 'Branch', render: (r) => branchMap[r.branchId]?.name || <span className="text-slate-400">All branches</span>, csv: (r) => branchMap[r.branchId]?.name || 'All' },
    { key: 'permissions', header: 'Permissions', render: (r) => (Array.isArray(r.permissions) ? <Badge tone="amber">Custom</Badge> : <Badge>Role default</Badge>), csv: (r) => (Array.isArray(r.permissions) ? 'Custom' : 'Role default') },
    { key: 'phone', header: 'Phone', render: (r) => r.phone || '—' },
    { key: 'joinedAt', header: 'Joined', sortable: true, render: (r) => formatDate(r.joinedAt) },
    { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <CrudPage
      title="Employees"
      label="Employee"
      description="Staff accounts, roles, branch assignment and permissions."
      hooks={employeeHooks}
      columns={columns}
      fields={fields}
      schema={employeeSchema}
      searchKeys={['name', 'email', 'phone']}
      filters={[
        { key: 'role', label: 'Roles', options: ROLE_OPTIONS },
        { key: 'branchId', label: 'Branches', options: branchOptions },
        { key: 'status', label: 'Statuses', options: STATUS_OPTIONS },
      ]}
      initialSort="name"
      emptyValues={{ name: '', email: '', phone: '', role: 'cashier', branchId: branchOptions[0]?.value || '', status: 'active', password: '' }}
      toForm={(r) => ({ ...r, branchId: r.branchId || '', password: '' })}
      toPayload={(v) => {
        const { id, password, ...rest } = v;
        return { ...rest, branchId: rest.branchId || null, ...(password ? { password } : {}) };
      }}
      onRowClick={(r) => navigate(`/app/employees/${r.id}`)}
      rowActions={(r) => [
        { label: 'View details', icon: Eye, onClick: () => navigate(`/app/employees/${r.id}`) },
        { label: 'Permissions', icon: ShieldCheck, onClick: () => navigate(`/app/employees/${r.id}?tab=permissions`) },
      ]}
      above={
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Employees" value={data.length} icon={Users} />
          <StatCard label="Active" value={data.filter((u) => u.status === 'active').length} icon={UserCheck} tone="green" />
          <StatCard label="Inactive" value={data.filter((u) => u.status !== 'active').length} icon={UserX} tone="red" />
          <StatCard label="Custom permissions" value={data.filter((u) => Array.isArray(u.permissions)).length} icon={ShieldCheck} tone="amber" />
        </div>
      }
    />
  );
}
