import { useEffect, useRef, useState } from 'react';
import { cn } from '@/utils/helpers';

/**
 * Lightweight dropdown menu.
 * items: [{ label, icon, onClick, danger, disabled, divider }]
 */
export function Dropdown({ trigger, items = [], align = 'right', width = 'w-52', children, className }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div ref={ref} className={cn('relative inline-block', className)}>
      <div onClick={() => setOpen((o) => !o)}>{typeof trigger === 'function' ? trigger(open) : trigger}</div>
      {open && (
        <div
          className={cn(
            'animate-in absolute z-40 mt-1.5 overflow-hidden rounded-lg border bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900',
            align === 'right' ? 'right-0' : 'left-0',
            width,
          )}
        >
          {children
            ? typeof children === 'function'
              ? children(() => setOpen(false))
              : children
            : items.map((it, i) =>
                it.divider ? (
                  <div key={i} className="my-1 border-t" />
                ) : (
                  <button
                    key={i}
                    type="button"
                    disabled={it.disabled}
                    onClick={() => {
                      setOpen(false);
                      it.onClick?.();
                    }}
                    className={cn(
                      'flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                      it.danger ? 'text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10' : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800',
                    )}
                  >
                    {it.icon && <it.icon className="h-4 w-4 shrink-0 opacity-70" />}
                    {it.label}
                  </button>
                ),
              )}
        </div>
      )}
    </div>
  );
}
