import { z } from 'zod';

/** Small Zod helpers shared by forms */
export const req = (label = 'This field') => z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`);
export const opt = z.string().trim().nullish();
export const num = (min = 0, label = 'Value') => z.number({ error: 'Enter a valid number' }).min(min, `${label} must be at least ${min}`);
export const optNum = z.number().nullish().or(z.nan().transform(() => null));
export const email = z.string().trim().email('Enter a valid email address');
export const optEmail = z.string().trim().email('Enter a valid email address').or(z.literal('')).nullish();
export const phone = z.string().trim().min(6, 'Enter a valid phone number').regex(/^[+\d][\d\s()-]+$/, 'Enter a valid phone number');
export const optPhone = z.string().trim().regex(/^[+\d][\d\s()-]*$/, 'Enter a valid phone number').or(z.literal('')).nullish();
export const status = z.enum(['active', 'inactive']);

export const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];
