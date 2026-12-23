import { useEffect, useId, useRef, useState } from 'react';
import { CameraOff, Loader2 } from 'lucide-react';
import { Html5Qrcode, Html5QrcodeSupportedFormats as F } from 'html5-qrcode';

const FORMATS = [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.CODE_93, F.ITF, F.QR_CODE];

/**
 * Camera-based barcode scanner (html5-qrcode). Requires HTTPS or localhost.
 * Duplicate reads of the same code within `cooldown` ms are ignored so a
 * barcode held in front of the camera is only added once.
 */
export function CameraScanner({ active = true, onScan, cooldown = 1800, className }) {
  const rawId = useId();
  const elId = `cam-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const [state, setState] = useState('idle'); // idle | starting | running | error
  const [error, setError] = useState('');
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    if (!active) return undefined;
    let cancelled = false;
    let last = { code: '', at: 0 };
    const scanner = new Html5Qrcode(elId, { formatsToSupport: FORMATS, verbose: false });
    setState('starting');
    const started = scanner
      .start(
        { facingMode: 'environment' },
        { fps: 12, qrbox: (w, h) => ({ width: Math.min(320, w * 0.85), height: Math.min(160, h * 0.6) }) },
        (text) => {
          const now = Date.now();
          if (text === last.code && now - last.at < cooldown) return;
          last = { code: text, at: now };
          onScanRef.current?.(text, { source: 'camera' });
        },
        () => {},
      )
      .then(() => !cancelled && setState('running'))
      .catch((e) => {
        if (cancelled) return;
        setState('error');
        setError(/permission|NotAllowed/i.test(String(e)) ? 'Camera permission was denied. Allow camera access in your browser settings.' : /NotFound|no camera/i.test(String(e)) ? 'No camera was found on this device.' : 'Unable to start the camera. Camera scanning needs HTTPS or localhost.');
      });
    return () => {
      cancelled = true;
      started.finally(() => {
        if (scanner.isScanning) scanner.stop().then(() => scanner.clear()).catch(() => {});
      });
    };
  }, [active, elId, cooldown]);

  return (
    <div className={className}>
      <div className="relative overflow-hidden rounded-lg bg-slate-900">
        <div id={elId} className="min-h-[220px] w-full [&_video]:w-full [&_video]:object-cover" />
        {state === 'starting' && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-slate-300"><Loader2 className="h-5 w-5 animate-spin" /> Starting camera…</div>
        )}
        {state === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-slate-300">
            <CameraOff className="h-8 w-8 text-slate-500" />
            {error}
          </div>
        )}
      </div>
      {state === 'running' && <p className="mt-2 text-center text-xs text-slate-500">Point the camera at a barcode. Matching products are added automatically.</p>}
    </div>
  );
}
