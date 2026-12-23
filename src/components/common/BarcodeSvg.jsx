import { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { cn } from '@/utils/helpers';

/**
 * Renders a barcode as SVG with JsBarcode.
 * Shows an inline error instead of crashing when the value is invalid for the format.
 */
export function BarcodeSvg({ value, format = 'CODE128', width = 2, height = 60, displayValue = true, fontSize = 14, margin = 6, className, background = '#ffffff' }) {
  const ref = useRef(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!ref.current || !value) return;
    try {
      JsBarcode(ref.current, String(value), { format, width, height, displayValue, fontSize, margin, background, lineColor: '#000000', font: 'Inter, sans-serif' });
      setError(null);
    } catch {
      setError(`“${value}” is not valid for ${format}`);
    }
  }, [value, format, width, height, displayValue, fontSize, margin, background]);

  if (!value) return <div className={cn('text-xs text-slate-400', className)}>No barcode</div>;
  return (
    <>
      <svg ref={ref} className={cn(error && 'hidden', 'max-w-full', className)} />
      {error && <div className="rounded-md bg-red-50 px-2 py-1 text-xs text-red-600">{error}</div>}
    </>
  );
}
