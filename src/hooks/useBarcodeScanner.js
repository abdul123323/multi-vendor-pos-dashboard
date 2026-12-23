import { useEffect, useRef } from 'react';

/**
 * Detects input from USB / Bluetooth HID barcode scanners.
 *
 * Most retail scanners act as a keyboard ("keyboard wedge"): they type the
 * code very quickly and finish with Enter. We buffer keystrokes that arrive
 * within `maxInterval` ms of each other and fire `onScan` when Enter (or Tab)
 * ends a sequence of at least `minLength` characters.
 *
 * Keystrokes typed into regular inputs are ignored unless the element has
 * data-scanner-input="true" (e.g. the POS search box), so normal typing
 * elsewhere is unaffected.
 */
export function useBarcodeScanner(onScan, { enabled = true, minLength = 4, maxInterval = 45 } = {}) {
  const buffer = useRef('');
  const last = useRef(0);
  const handler = useRef(onScan);
  handler.current = onScan;

  useEffect(() => {
    if (!enabled) return undefined;
    const onKeyDown = (e) => {
      const target = e.target;
      const isField = target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (isField && target.dataset.scannerInput !== 'true') return;

      const now = performance.now();
      if (now - last.current > maxInterval) buffer.current = '';
      last.current = now;

      if (e.key === 'Enter' || e.key === 'Tab') {
        const code = buffer.current;
        buffer.current = '';
        if (code.length >= minLength) {
          e.preventDefault();
          handler.current(code, { source: 'scanner' });
        }
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) buffer.current += e.key;
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [enabled, minLength, maxInterval]);
}
