import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn, getPath } from '@/utils/helpers';
import { useUiStore } from '@/store/uiStore';
import { EmptyState, ErrorState, Skeleton } from '../common/ui';

/**
 * Reusable data table.
 * columns: [{ key, header, render?(row), sortable?, className?, headerClassName?, align? }]
 * table: object from useTableState (rows, sort, pagination, selection)
 */
export function DataTable({ columns, table, rows: rowsProp, loading, error, onRetry, selectable = false, onRowClick, empty, rowClassName, footer }) {
  const compact = useUiStore((s) => s.compactTables);
  const rows = rowsProp || table?.rows || [];
  const allSelected = selectable && rows.length > 0 && rows.every((r) => table.selected.includes(r.id));

  return (
    <div>
      <div className="scrollbar-thin overflow-x-auto">
        <table className="w-full min-w-[640px]">
          <thead className="border-b bg-slate-50/80 dark:bg-slate-900/60">
            <tr>
              {selectable && (
                <th className="w-10 px-4">
                  <input type="checkbox" className="h-4 w-4 rounded accent-brand-600" checked={allSelected} onChange={table.toggleSelectAll} aria-label="Select all" />
                </th>
              )}
              {columns.map((c) => (
                <th key={c.key} className={cn('th', c.align === 'right' && 'text-right', c.align === 'center' && 'text-center', c.headerClassName)}>
                  {c.sortable && table ? (
                    <button type="button" onClick={() => table.toggleSort(c.sortKey || c.key)} className={cn('inline-flex items-center gap-1 uppercase hover:text-slate-800 dark:hover:text-white', c.align === 'right' && 'flex-row-reverse')}>
                      {c.header}
                      {table.sortBy === (c.sortKey || c.key) ? table.sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" /> : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <tr key={i}>
                  {selectable && <td className="td" />}
                  {columns.map((c) => (
                    <td key={c.key} className="td">
                      <Skeleton className="h-4 w-full max-w-[160px]" />
                    </td>
                  ))}
                </tr>
              ))
            ) : error ? (
              <tr>
                <td colSpan={columns.length + (selectable ? 1 : 0)}>
                  <ErrorState error={error} onRetry={onRetry} />
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (selectable ? 1 : 0)}>{empty || <EmptyState title="No records found" description={table?.hasActiveFilters ? 'Try adjusting your search or filters.' : undefined} />}</td>
              </tr>
            ) : (
              rows.map((row, idx) => (
                <tr
                  key={row.id ?? idx}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn('transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40', onRowClick && 'cursor-pointer', selectable && table.selected.includes(row.id) && 'bg-brand-50/50 dark:bg-brand-500/5', rowClassName?.(row))}
                >
                  {selectable && (
                    <td className="px-4" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" className="h-4 w-4 rounded accent-brand-600" checked={table.selected.includes(row.id)} onChange={() => table.toggleSelect(row.id)} aria-label="Select row" />
                    </td>
                  )}
                  {columns.map((c) => (
                    <td key={c.key} className={cn('td', compact && 'py-2', c.align === 'right' && 'text-right', c.align === 'center' && 'text-center', c.className)}>
                      {c.render ? c.render(row) : (getPath(row, c.key) ?? '—')}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
          {footer}
        </table>
      </div>
      {table && !loading && !error && table.total > 0 && <Pagination table={table} />}
    </div>
  );
}

export function Pagination({ table }) {
  const { page, totalPages, total, pageSize, setPage, setPageSize } = table;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  const pages = [];
  for (let p = Math.max(1, page - 2); p <= Math.min(totalPages, page + 2); p++) pages.push(p);
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t px-4 py-3 text-sm sm:flex-row">
      <div className="flex items-center gap-3 text-slate-500">
        <span>
          Showing <b className="font-medium text-slate-700 dark:text-slate-200">{start}–{end}</b> of <b className="font-medium text-slate-700 dark:text-slate-200">{total}</b>
        </span>
        <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="input h-8 w-auto py-0 pr-7 text-xs" aria-label="Rows per page">
          {[10, 20, 50, 100].map((n) => (
            <option key={n} value={n}>
              {n} / page
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800" aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pages[0] > 1 && <span className="px-1 text-slate-400">…</span>}
        {pages.map((p) => (
          <button key={p} type="button" onClick={() => setPage(p)} className={cn('h-8 min-w-8 rounded-md px-2 font-medium', p === page ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800')}>
            {p}
          </button>
        ))}
        {pages[pages.length - 1] < totalPages && <span className="px-1 text-slate-400">…</span>}
        <button type="button" onClick={() => setPage(page + 1)} disabled={page >= totalPages} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800" aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/** Toolbar row above tables (search + filters + actions) */
export function TableToolbar({ children, className }) {
  return <div className={cn('flex flex-col gap-3 border-b px-4 py-3 lg:flex-row lg:items-center', className)}>{children}</div>;
}

/** Bar shown when rows are selected */
export function BulkBar({ count, onClear, children }) {
  if (!count) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 border-b bg-brand-50/70 px-4 py-2.5 text-sm dark:bg-brand-500/10">
      <span className="font-medium text-brand-700 dark:text-brand-200">{count} selected</span>
      <div className="flex flex-wrap gap-2">{children}</div>
      <button type="button" onClick={onClear} className="ml-auto text-xs font-medium text-slate-500 hover:text-slate-800">
        Clear selection
      </button>
    </div>
  );
}
