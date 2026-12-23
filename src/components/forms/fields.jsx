import { forwardRef, useRef } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { cn, fileToDataUrl } from '@/utils/helpers';

export function Field({ label, error, hint, required, className, children, htmlFor }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="label">
          {label}
          {required && <span className="ml-0.5 text-red-500">*</span>}
        </label>
      )}
      {children}
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

const errMsg = (error) => (typeof error === 'string' ? error : error?.message);

export const Input = forwardRef(function Input({ label, error, hint, required, className, inputClassName, prefix, suffix, id, ...props }, ref) {
  const fid = id || props.name;
  return (
    <Field label={label} error={errMsg(error)} hint={hint} required={required} className={className} htmlFor={fid}>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-slate-400">{prefix}</span>}
        <input
          ref={ref}
          id={fid}
          className={cn('input', prefix && 'pl-9', suffix && 'pr-12', error && 'border-red-400 focus:border-red-500 focus:ring-red-500/15', inputClassName)}
          aria-invalid={!!error}
          {...props}
        />
        {suffix && <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-slate-400">{suffix}</span>}
      </div>
    </Field>
  );
});

export const Select = forwardRef(function Select({ label, error, hint, required, className, options = [], placeholder, id, ...props }, ref) {
  const fid = id || props.name;
  return (
    <Field label={label} error={errMsg(error)} hint={hint} required={required} className={className} htmlFor={fid}>
      <select ref={ref} id={fid} className={cn('input pr-8', error && 'border-red-400')} aria-invalid={!!error} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
});

export const Textarea = forwardRef(function Textarea({ label, error, hint, required, className, rows = 3, id, ...props }, ref) {
  const fid = id || props.name;
  return (
    <Field label={label} error={errMsg(error)} hint={hint} required={required} className={className} htmlFor={fid}>
      <textarea ref={ref} id={fid} rows={rows} className={cn('input h-auto py-2', error && 'border-red-400')} {...props} />
    </Field>
  );
});

export const Checkbox = forwardRef(function Checkbox({ label, description, className, ...props }, ref) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-2.5', className)}>
      <input ref={ref} type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-brand-600" {...props} />
      <span>
        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</span>
        {description && <span className="block text-xs text-slate-500">{description}</span>}
      </span>
    </label>
  );
});

/** Controlled toggle switch */
export function Switch({ checked, onChange, label, description, disabled, className }) {
  return (
    <label className={cn('flex items-start justify-between gap-4', disabled ? 'opacity-60' : 'cursor-pointer', className)}>
      {(label || description) && (
        <span className="min-w-0">
          <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">{label}</span>
          {description && <span className="block text-xs text-slate-500">{description}</span>}
        </span>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={!!checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn('relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-brand-600' : 'bg-slate-300 dark:bg-slate-700')}
      >
        <span className={cn('absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', checked && 'translate-x-5')} />
      </button>
    </label>
  );
}

/**
 * Image upload UI. Reads files as data URLs (stored in mock data).
 * When the backend provides an upload endpoint, replace fileToDataUrl with an
 * upload call that returns the stored image URL.
 */
export function ImageUpload({ value = [], onChange, multiple = false, max = 5, label, hint = 'PNG or JPG, up to 2 MB', className, square = false }) {
  const ref = useRef(null);
  const images = Array.isArray(value) ? value : value ? [value] : [];

  const onFiles = async (files) => {
    const list = Array.from(files || []);
    const valid = list.filter((f) => {
      if (!f.type.startsWith('image/')) {
        toast.error(`${f.name} is not an image`);
        return false;
      }
      if (f.size > 2 * 1024 * 1024) {
        toast.error(`${f.name} is larger than 2 MB`);
        return false;
      }
      return true;
    });
    const urls = await Promise.all(valid.map(fileToDataUrl));
    if (multiple) onChange([...images, ...urls].slice(0, max));
    else onChange(urls[0] || '');
    if (ref.current) ref.current.value = '';
  };

  const remove = (i) => (multiple ? onChange(images.filter((_, idx) => idx !== i)) : onChange(''));

  return (
    <Field label={label} hint={hint} className={className}>
      <div className="flex flex-wrap gap-3">
        {images.map((src, i) => (
          <div key={i} className={cn('group relative overflow-hidden rounded-lg border bg-slate-50 dark:bg-slate-800', square ? 'h-24 w-24' : 'h-24 w-24')}>
            <img src={src} alt="" className="h-full w-full object-cover" />
            <button type="button" onClick={() => remove(i)} className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100" aria-label="Remove image">
              <X className="h-3 w-3" />
            </button>
            {multiple && i === 0 && <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 text-[10px] text-white">Cover</span>}
          </div>
        ))}
        {(multiple ? images.length < max : images.length === 0) && (
          <button
            type="button"
            onClick={() => ref.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              onFiles(e.dataTransfer.files);
            }}
            className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 text-slate-400 transition hover:border-brand-500 hover:text-brand-600 dark:border-slate-700"
          >
            <ImagePlus className="h-6 w-6" />
            <span className="text-xs font-medium">Upload</span>
          </button>
        )}
      </div>
      <input ref={ref} type="file" accept="image/*" multiple={multiple} className="hidden" onChange={(e) => onFiles(e.target.files)} />
    </Field>
  );
}
