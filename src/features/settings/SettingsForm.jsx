import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Save, RotateCcw } from 'lucide-react';
import { Card, CardHeader } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { useUpdateSettings } from '@/hooks/useData';

/**
 * Shared card + footer for a settings section form.
 * Shows Save / Discard only enabled when the form is dirty.
 */
export function SettingsCard({ title, description, children, footer, form, onSubmit, saving, aside }) {
  const dirty = form?.formState.isDirty;
  return (
    <form onSubmit={form ? form.handleSubmit(onSubmit) : onSubmit} noValidate>
      <Card>
        <CardHeader title={title} subtitle={description} action={aside} />
        <div className="space-y-5 p-5">{children}</div>
        {(form || footer) && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-slate-50/60 px-5 py-3 dark:bg-slate-900/40">
            {footer}
            {form && (
              <>
                {dirty && <span className="mr-auto text-xs font-medium text-amber-600">Unsaved changes</span>}
                <Button variant="ghost" icon={RotateCcw} onClick={() => form.reset()} disabled={!dirty || saving}>
                  Discard
                </Button>
                <Button type="submit" icon={Save} loading={saving} disabled={!dirty}>
                  Save changes
                </Button>
              </>
            )}
          </div>
        )}
      </Card>
    </form>
  );
}

/**
 * React Hook Form bound to one section of the business settings document.
 * `toForm` / `fromForm` let a section reshape values (e.g. arrays ↔ strings).
 */
export function useSettingsSection(settings, section, { schema, toForm = (v) => v, fromForm = (v) => v } = {}) {
  const initial = toForm(settings?.[section] || {});
  const form = useForm({ resolver: schema ? zodResolver(schema) : undefined, defaultValues: initial });
  const update = useUpdateSettings();

  useEffect(() => {
    if (settings) form.reset(toForm(settings[section] || {}));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  const onSubmit = async (values) => {
    const saved = await update.mutateAsync({ section, data: fromForm(values) });
    form.reset(toForm(saved?.[section] || values));
  };
  return { form, onSubmit, saving: update.isPending };
}

/** Two-column grid helper */
export const Grid = ({ children, cols = 2 }) => <div className={cols === 3 ? 'grid gap-4 sm:grid-cols-3' : 'grid gap-4 sm:grid-cols-2'}>{children}</div>;

/** Group of toggles separated by dividers */
export const SwitchGroup = ({ children }) => <div className="divide-y rounded-lg border dark:divide-slate-800 [&>*]:px-4 [&>*]:py-3">{children}</div>;
