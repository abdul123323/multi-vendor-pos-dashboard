import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { authService } from '@/services/authService';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/forms/fields';
import { API_CONFIG } from '@/api/config';

const schema = z.object({ email: z.string().trim().email('Enter a valid email') });

export default function ForgotPasswordPage() {
  const { register, handleSubmit, getValues, formState: { errors } } = useForm({ resolver: zodResolver(schema) });
  const m = useMutation({ mutationFn: authService.forgotPassword });

  if (m.isSuccess) {
    const email = getValues('email');
    return (
      <div className="text-center">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-500/10">
          <MailCheck className="h-6 w-6 text-emerald-600" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
        <p className="mt-2 text-sm text-slate-500">{m.data.message}</p>
        {API_CONFIG.useMock && (
          <Link to={`/reset-password?token=${encodeURIComponent(email)}`} className="mt-6 inline-block text-sm font-medium text-brand-600 hover:underline">
            Demo: open the reset link →
          </Link>
        )}
        <div className="mt-8">
          <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300">
            <ArrowLeft className="h-4 w-4" /> Back to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Link to="/login" className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" /> Back to sign in
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Forgot your password?</h1>
      <p className="mt-1.5 text-sm text-slate-500">Enter the email linked to your account and we'll send a reset link.</p>
      <form onSubmit={handleSubmit((v) => m.mutate(v))} className="mt-8 space-y-4" noValidate>
        <Input label="Email address" type="email" placeholder="you@company.com" error={errors.email} {...register('email')} />
        <Button type="submit" size="lg" className="w-full" loading={m.isPending}>
          Send reset link
        </Button>
      </form>
    </div>
  );
}
