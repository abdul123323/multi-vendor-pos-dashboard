import { useSearchParams } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, User } from 'lucide-react';
import { useAppMutation } from '@/hooks/useCrud';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/store/authStore';
import { ROLE_LABELS } from '@/utils/constants';
import { formatDateTime } from '@/utils/helpers';
import { Card, CardHeader, PageHeader, Tabs, Avatar, Badge, InfoList } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { Input, ImageUpload } from '@/components/forms/fields';
import { passwordSchema, PasswordStrength } from './passwordSchema';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  phone: z.string().trim().optional(),
  avatar: z.string().optional(),
});

const pwSchema = z
  .object({ currentPassword: z.string().min(1, 'Required'), newPassword: passwordSchema, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { message: 'Passwords do not match', path: ['confirm'] })
  .refine((v) => v.newPassword !== v.currentPassword, { message: 'New password must differ from current', path: ['newPassword'] });

function ProfileForm() {
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const { register, handleSubmit, control, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(profileSchema),
    values: { name: user?.name || '', phone: user?.phone || '', avatar: user?.avatar || '' },
  });
  const m = useAppMutation(authService.updateProfile, { success: 'Profile updated', onSuccess: (u) => updateUser(u) });
  return (
    <form onSubmit={handleSubmit((v) => m.mutate(v))} className="space-y-5 p-5">
      <Controller name="avatar" control={control} render={({ field }) => <ImageUpload label="Profile photo" value={field.value} onChange={field.onChange} />} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Full name" required error={errors.name} {...register('name')} />
        <Input label="Phone" error={errors.phone} {...register('phone')} />
        <Input label="Email" value={user?.email} disabled hint="Contact an administrator to change your email" />
        <Input label="Role" value={ROLE_LABELS[user?.role]} disabled />
      </div>
      <div className="flex justify-end">
        <Button type="submit" loading={m.isPending} disabled={!isDirty}>
          Save changes
        </Button>
      </div>
    </form>
  );
}

function PasswordForm() {
  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm({ resolver: zodResolver(pwSchema) });
  const m = useAppMutation(authService.changePassword, { success: 'Password changed successfully', onSuccess: () => reset({ currentPassword: '', newPassword: '', confirm: '' }) });
  return (
    <form onSubmit={handleSubmit(({ currentPassword, newPassword }) => m.mutate({ currentPassword, newPassword }))} className="max-w-md space-y-4 p-5">
      <Input label="Current password" type="password" error={errors.currentPassword} {...register('currentPassword')} />
      <div>
        <Input label="New password" type="password" error={errors.newPassword} {...register('newPassword')} />
        <PasswordStrength value={watch('newPassword')} />
      </div>
      <Input label="Confirm new password" type="password" error={errors.confirm} {...register('confirm')} />
      <Button type="submit" loading={m.isPending}>
        Update password
      </Button>
    </form>
  );
}

export default function ProfilePage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'profile';
  const user = useAuthStore((s) => s.user);
  const business = useAuthStore((s) => s.business);

  return (
    <div>
      <PageHeader title="My profile" description="Manage your personal information and account security." />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit p-6 text-center">
          <Avatar name={user?.name} src={user?.avatar} size="xl" className="mx-auto" />
          <h2 className="mt-4 text-lg font-semibold">{user?.name}</h2>
          <p className="text-sm text-slate-500">{user?.email}</p>
          <Badge tone="indigo" className="mt-3">
            {ROLE_LABELS[user?.role]}
          </Badge>
          <div className="mt-6 border-t pt-5 text-left">
            <InfoList cols={1} items={[{ label: 'Business', value: business?.name || 'RetailPro Platform' }, { label: 'Last sign-in', value: formatDateTime(user?.lastLoginAt) }, { label: 'Member since', value: formatDateTime(user?.joinedAt) }]} />
          </div>
        </Card>
        <Card>
          <div className="px-5 pt-2">
            <Tabs
              value={tab}
              onChange={(t) => setParams({ tab: t })}
              tabs={[
                { value: 'profile', label: 'Profile', icon: User },
                { value: 'password', label: 'Change password', icon: KeyRound },
              ]}
            />
          </div>
          {tab === 'password' ? (
            <>
              <CardHeader title="Change password" subtitle="Use at least 8 characters with an uppercase letter and a number." className="border-t-0" />
              <PasswordForm />
            </>
          ) : (
            <ProfileForm />
          )}
        </Card>
      </div>
    </div>
  );
}
