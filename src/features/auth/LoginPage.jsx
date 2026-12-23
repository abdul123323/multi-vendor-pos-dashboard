import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { toast } from 'sonner';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authService } from '@/services/authService';
import { tokenStorage } from '@/api/tokenStorage';
import { useAuthStore } from '@/store/authStore';
import { homePathFor } from '@/routes/guards';
import { Button } from '@/components/common/Button';
import { Input, Checkbox } from '@/components/forms/fields';

const schema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
  remember: z.boolean().optional(),
});

export default function LoginPage() {
  const [show, setShow] = useState(false);
  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const { register, handleSubmit, setValue, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '', remember: true } });

  const login = useMutation({
    mutationFn: authService.login,
    meta: { silent: true },
    onSuccess: (res) => {
      tokenStorage.setTokens({ accessToken: res.accessToken });
      qc.clear();
      setSession(res);
      toast.success(`Welcome back, ${res.user.name.split(' ')[0]}`);
      const from = location.state?.from;
      const home = homePathFor(res.user);
      const sameArea = from && ((home.startsWith('/admin') && from.startsWith('/admin')) || (!home.startsWith('/admin') && !from.startsWith('/admin')));
      navigate(sameArea ? from : home, { replace: true });
    },
  });

  const fill = (acc) => {
    setValue('email', acc.email, { shouldValidate: true });
    setValue('password', acc.password, { shouldValidate: true });
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Sign in to your account</h1>
      <p className="mt-1.5 text-sm text-slate-500">Enter your credentials to access your dashboard.</p>

      <form onSubmit={handleSubmit((v) => login.mutate(v))} className="mt-8 space-y-4" noValidate>
        {login.error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">{login.error.message}</div>}
        <Input label="Email address" type="email" autoComplete="email" placeholder="you@company.com" error={errors.email} {...register('email')} />
        <div>
          <div className="relative">
            <Input label="Password" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" error={errors.password} inputClassName="pr-10" {...register('password')} />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute top-[34px] right-2.5 p-1 text-slate-400 hover:text-slate-600" aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <Checkbox label="Remember me" {...register('remember')} />
          <Link to="/forgot-password" className="text-sm font-medium text-brand-600 hover:text-brand-700">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" className="w-full" size="lg" loading={login.isPending} icon={LogIn}>
          Sign in
        </Button>
      </form>

      {import.meta.env.DEV ? <DevDemoAccounts onFill={fill} /> : null}
    </div>
  );
}

/** Dev-only credential filler. Loaded dynamically so production builds omit the accounts. */
function DevDemoAccounts({ onFill }) {
  const [demoAccounts, setDemoAccounts] = useState([]);

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    let active = true;
    import('@/mock-data/users').then((mod) => {
      if (active) setDemoAccounts(mod.demoAccounts ?? []);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!demoAccounts.length) return null;

  return (
    <div className="mt-8 rounded-xl border border-dashed p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Demo accounts</span>
        <span className="text-xs text-slate-400">Click to fill</span>
      </div>
      <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
        {demoAccounts.map((a) => (
          <button key={a.email} type="button" onClick={() => onFill(a)} className="min-w-0 rounded-lg border px-3 py-2 text-left transition hover:border-brand-500 hover:bg-brand-50/50 dark:hover:bg-brand-500/10">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">{a.label}</div>
            <div className="truncate text-[11px] text-slate-500">{a.email}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
