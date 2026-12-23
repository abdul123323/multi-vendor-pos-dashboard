import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useMutation } from '@tanstack/react-query';
import { authService } from '@/services/authService';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/forms/fields';
import { passwordSchema, PasswordStrength } from './passwordSchema';

const schema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: 'Passwords do not match', path: ['confirm'] });

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const navigate = useNavigate();
  const { register, handleSubmit, watch, formState: { errors } } = useForm({ resolver: zodResolver(schema) });
  const m = useMutation({
    mutationFn: authService.resetPassword,
    onSuccess: (r) => {
      toast.success(r.message);
      navigate('/login');
    },
  });

  if (!token) {
    return (
      <div className="text-center">
        <h1 className="text-2xl font-semibold">Invalid reset link</h1>
        <p className="mt-2 text-sm text-slate-500">This password reset link is invalid or has expired.</p>
        <Link to="/forgot-password" className="mt-6 inline-block">
          <Button>Request a new link</Button>
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Set a new password</h1>
      <p className="mt-1.5 text-sm text-slate-500">Choose a strong password you haven't used before.</p>
      <form onSubmit={handleSubmit((v) => m.mutate({ token, password: v.password }))} className="mt-8 space-y-4" noValidate>
        <div>
          <Input label="New password" type="password" error={errors.password} {...register('password')} />
          <PasswordStrength value={watch('password')} />
        </div>
        <Input label="Confirm password" type="password" error={errors.confirm} {...register('confirm')} />
        <Button type="submit" size="lg" className="w-full" loading={m.isPending}>
          Reset password
        </Button>
      </form>
    </div>
  );
}
