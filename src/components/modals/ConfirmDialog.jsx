import { useState } from 'react';
import { create } from 'zustand';
import { AlertTriangle, Info } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from '../common/Button';

const useConfirmStore = create((set) => ({
  request: null,
  open: (request) => set({ request }),
  close: () => set({ request: null }),
}));

/**
 * Promise-based confirmation dialog.
 *   const ok = await confirm({ title, message, confirmText, tone: 'danger' });
 * An optional async `onConfirm` runs while the dialog shows a loading state.
 */
export function confirm(options) {
  return new Promise((resolve) => {
    useConfirmStore.getState().open({ ...options, resolve });
  });
}

export function ConfirmDialogHost() {
  const { request, close } = useConfirmStore();
  const [loading, setLoading] = useState(false);
  if (!request) return null;
  const { title = 'Are you sure?', message, confirmText = 'Confirm', cancelText = 'Cancel', tone = 'danger', onConfirm, resolve } = request;

  const finish = (result) => {
    resolve(result);
    close();
  };
  const handleConfirm = async () => {
    if (onConfirm) {
      setLoading(true);
      try {
        await onConfirm();
      } catch {
        setLoading(false);
        return; // error toast is shown by the mutation layer; keep dialog open
      }
      setLoading(false);
    }
    finish(true);
  };

  return (
    <Modal open onClose={() => !loading && finish(false)} size="sm" closeOnBackdrop={!loading}>
      <div className="flex gap-4 pt-1">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${tone === 'danger' ? 'bg-red-50 text-red-600 dark:bg-red-500/10' : 'bg-brand-50 text-brand-600 dark:bg-brand-500/10'}`}>
          {tone === 'danger' ? <AlertTriangle className="h-5 w-5" /> : <Info className="h-5 w-5" />}
        </div>
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
          {message && <div className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{message}</div>}
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => finish(false)} disabled={loading}>
          {cancelText}
        </Button>
        <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={handleConfirm} loading={loading} autoFocus>
          {confirmText}
        </Button>
      </div>
    </Modal>
  );
}
