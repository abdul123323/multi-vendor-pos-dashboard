/**
 * Print helpers. We print through a hidden iframe so the app layout,
 * sidebars and dialogs never leak into the printout, and popup blockers
 * are not an issue.
 */
function collectStyles() {
  return Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
    .map((n) => n.outerHTML)
    .join('\n');
}

/** Print arbitrary HTML (already containing markup) */
export function printHtml(html, title = 'Print', { pageCss = '' } = {}) {
  const iframe = document.createElement('iframe');
  Object.assign(iframe.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>${collectStyles()}
    <style>
      html, body { background: #fff !important; color: #0f172a; }
      body { padding: 16px; font-family: Inter, system-ui, sans-serif; }
      .no-print, button { display: none !important; }
      table { width: 100%; border-collapse: collapse; }
      .print-area { visibility: visible !important; position: static !important; }
      ${pageCss}
    </style></head><body>${html}</body></html>`);
  doc.close();
  const run = () => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    setTimeout(() => iframe.remove(), 1000);
  };
  // wait for stylesheets/fonts
  setTimeout(run, 350);
}

/** Print an element by id with an optional heading */
export function printElement(id, title = 'Report', { heading = true, pageCss } = {}) {
  const el = document.getElementById(id);
  if (!el) return;
  const head = heading
    ? `<div style="margin-bottom:16px"><h1 style="font-size:20px;font-weight:600;margin:0">${title}</h1><p style="font-size:12px;color:#64748b;margin:4px 0 0">Printed ${new Date().toLocaleString()}</p></div>`
    : '';
  printHtml(head + el.innerHTML, title, { pageCss });
}
