import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Modal } from '@/components/modals/Modal';
import { Button } from '@/components/common/Button';
import { Input, Select, Textarea, Switch, ImageUpload } from './fields';
import { cn } from '@/utils/helpers';

/**
 * Config-driven create/edit modal used by simple CRUD modules
 * (categories, brands, branches, customers, suppliers, expenses, plans…).
 *
 * fields: [{ name, label, type: 'text'|'email'|'number'|'date'|'select'|'textarea'|'switch'|'image'|'password',
 *            options?, placeholder?, hint?, required?, full? (span 2 cols), hidden?(values) }]
 * Server-side field errors (AppError.fieldErrors) are mapped back onto inputs.
 */
export function EntityFormModal({ open, onClose, title, description, schema, fields, defaultValues, onSubmit, loading, submitText = 'Save', size = 'md' }) {
  const { register, handleSubmit, control, reset, watch, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues });

  useEffect(() => {
    if (open) reset(defaultValues);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const values = watch();
  const submit = handleSubmit(async (v) => {
    try {
      await onSubmit(v);
    } catch (e) {
      Object.entries(e?.fieldErrors || {}).forEach(([k, msg]) => setError(k, { message: msg }));
    }
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size={size}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={loading}>{submitText}</Button>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {fields.filter((f) => !f.hidden?.(values)).map((f) => {
          const cls = cn((f.full || ['textarea', 'image', 'switch'].includes(f.type)) && 'sm:col-span-2');
          const err = errors[f.name];
          if (f.type === 'select') return <Select key={f.name} className={cls} label={f.label} required={f.required} options={f.options || []} placeholder={f.placeholder} hint={f.hint} error={err} {...register(f.name)} />;
          if (f.type === 'textarea') return <Textarea key={f.name} className={cls} label={f.label} required={f.required} placeholder={f.placeholder} hint={f.hint} error={err} {...register(f.name)} />;
          if (f.type === 'switch')
            return <Controller key={f.name} name={f.name} control={control} render={({ field }) => <Switch className={cls} label={f.label} description={f.hint} checked={!!field.value} onChange={field.onChange} />} />;
          if (f.type === 'image')
            return <Controller key={f.name} name={f.name} control={control} render={({ field }) => <ImageUpload className={cls} label={f.label} value={field.value} onChange={field.onChange} />} />;
          return (
            <Input
              key={f.name}
              className={cls}
              type={f.type || 'text'}
              step={f.type === 'number' ? f.step || 'any' : undefined}
              label={f.label}
              required={f.required}
              placeholder={f.placeholder}
              hint={f.hint}
              prefix={f.prefix}
              error={err}
              {...register(f.name, f.type === 'number' ? { valueAsNumber: true } : undefined)}
            />
          );
        })}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
