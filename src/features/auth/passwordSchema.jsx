import { z } from 'zod';
import { cn } from '@/utils/helpers';

export const passwordSchema = z
  .string()
  .min(8, 'At least 8 characters')
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/[0-9]/, 'Include a number');

export function PasswordStrength({ value = '' }) {
  const score = [value.length >= 8, /[A-Z]/.test(value), /[0-9]/.test(value), /[^A-Za-z0-9]/.test(value), value.length >= 12].filter(Boolean).length;
  const label = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong', 'Very strong'][score];
  const color = score <= 1 ? 'bg-red-500' : score <= 2 ? 'bg-amber-500' : score <= 3 ? 'bg-yellow-400' : 'bg-emerald-500';
  if (!value) return null;
  return (
    <div className="mt-2">
      <div className="flex gap-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className={cn('h-1 flex-1 rounded-full', i < score ? color : 'bg-slate-200 dark:bg-slate-700')} />
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-500">{label}</p>
    </div>
  );
}
