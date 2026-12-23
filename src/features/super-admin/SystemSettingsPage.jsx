import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { RotateCcw } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { planHooks, useSystemSettings, useUpdateSystemSettings } from '@/hooks/useData';
import { useAppMutation } from '@/hooks/useCrud';
import { systemService } from '@/services/businessService';
import { Card, CardHeader, PageHeader, PageSkeleton } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { Input, Select, Switch } from '@/components/forms/fields';
import { confirm } from '@/components/modals/ConfirmDialog';
import { CURRENCIES } from '@/utils/helpers';
import { API_CONFIG } from '@/api/config';

const schema = z.object({
  platformName: z.string().trim().min(2),
  supportEmail: z.email('Enter a valid email'),
  defaultCurrency: z.string(),
  defaultPlanId: z.string(),
  trialDays: z.number().int().min(0).max(90),
  passwordMinLength: z.number().int().min(6).max(32),
  sessionTimeoutMinutes: z.number().int().min(5).max(1440),
  allowSelfRegistration: z.boolean(),
  maintenanceMode: z.boolean(),
  twoFactorRequired: z.boolean(),
});

export default function SystemSettingsPage() {
  const { data, isLoading } = useSystemSettings();
  const { data: plans = [] } = planHooks.useList();
  const save = useUpdateSystemSettings();
  const qc = useQueryClient();
  const resetDemo = useAppMutation(systemService.resetDemoData, { success: 'Demo data restored', onSuccess: () => qc.invalidateQueries() });
  const { register, handleSubmit, control, formState: { errors, isDirty } } = useForm({ resolver: zodResolver(schema), values: data });

  if (isLoading || !data) return <PageSkeleton />;
  const sw = (name, label, description) => <Controller name={name} control={control} render={({ field }) => <Switch label={label} description={description} checked={field.value} onChange={field.onChange} />} />;

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-6">
      <PageHeader title="System settings" description="Platform-wide configuration that applies to every tenant." actions={<Button type="submit" loading={save.isPending} disabled={!isDirty}>Save changes</Button>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="General" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Input label="Platform name" error={errors.platformName} {...register('platformName')} />
            <Input label="Support email" error={errors.supportEmail} {...register('supportEmail')} />
            <Select label="Default currency" options={Object.keys(CURRENCIES).map((c) => ({ value: c, label: c }))} {...register('defaultCurrency')} />
            <Select label="Default plan for new businesses" options={plans.map((p) => ({ value: p.id, label: p.name }))} {...register('defaultPlanId')} />
            <Input label="Trial length (days)" type="number" error={errors.trialDays} {...register('trialDays', { valueAsNumber: true })} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Security" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Input label="Minimum password length" type="number" error={errors.passwordMinLength} {...register('passwordMinLength', { valueAsNumber: true })} />
            <Input label="Session timeout (minutes)" type="number" error={errors.sessionTimeoutMinutes} {...register('sessionTimeoutMinutes', { valueAsNumber: true })} />
            <div className="space-y-4 sm:col-span-2">{sw('twoFactorRequired', 'Require two-factor authentication', 'All tenant users must enroll 2FA at next sign-in.')}</div>
          </div>
        </Card>
        <Card>
          <CardHeader title="Access" />
          <div className="space-y-5 p-5">
            {sw('allowSelfRegistration', 'Allow self-registration', 'Businesses can sign up without a super admin.')}
            {sw('maintenanceMode', 'Maintenance mode', 'Tenants see a maintenance notice; super admins keep access.')}
          </div>
        </Card>
        {API_CONFIG.useMock && (
          <Card>
            <CardHeader title="Demo data" subtitle="Only available while running on mock data." />
            <div className="flex items-center justify-between gap-4 p-5">
              <p className="text-sm text-slate-500">Restore every tenant's products, sales, stock and settings to the original demo dataset.</p>
              <Button type="button" variant="secondary" icon={RotateCcw} onClick={() => confirm({ title: 'Reset all demo data?', message: 'All changes made in this browser will be lost.', confirmText: 'Reset', onConfirm: () => resetDemo.mutateAsync() })}>
                Reset
              </Button>
            </div>
          </Card>
        )}
      </div>
    </form>
  );
}
