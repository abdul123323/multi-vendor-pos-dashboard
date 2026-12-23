import { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Printer, Trash2, CheckCircle2, XCircle, FilterX } from 'lucide-react';
import { Card, PageHeader } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { RowActions } from '@/components/common/RowActions';
import { SearchInput } from '@/components/common/ui';
import { DataTable, TableToolbar, BulkBar } from './DataTable';
import { EntityFormModal } from '@/components/forms/EntityFormModal';
import { confirm } from '@/components/modals/ConfirmDialog';
import { useTableState } from '@/hooks/useTableState';
import { exportToCsv } from '@/utils/helpers';
import { printElement } from '@/utils/print';

/**
 * Generic, config-driven CRUD screen used by simple modules (brands, branches,
 * customers, suppliers, expenses, employees, plans…). Provides search, filters,
 * sorting, pagination, bulk delete / status, CSV export, print, create & edit
 * modal and delete confirmation — so no module ships dead buttons.
 *
 * Required: title, hooks (from createCrudHooks), columns, fields, schema.
 */
export function CrudPage({
  title,
  description,
  label = 'Record',
  hooks,
  columns,
  fields,
  schema,
  searchKeys = ['name'],
  searchPlaceholder,
  filters = [],
  initialSort = null,
  initialDir = 'asc',
  emptyValues = {},
  toForm = (row) => row,
  toPayload = (v) => v,
  canManage = true,
  bulkStatus = true,
  onRowClick,
  rowActions,
  headerActions,
  exportColumns,
  filterFn,
  rows: rowsOverride,
  formSize = 'md',
  formDescription,
  above,
  hideHeader = false,
}) {
  const list = hooks.useList();
  const data = rowsOverride || list.data || [];
  const table = useTableState(data, { searchKeys, initialSort, initialDir, filterFn });
  const [editing, setEditing] = useState(null); // null | 'new' | row

  const create = hooks.useCreate({ onSuccess: () => setEditing(null) });
  const update = hooks.useUpdate({ onSuccess: () => setEditing(null) });
  const remove = hooks.useRemove();
  const bulkRemove = hooks.useBulkRemove({ onSuccess: () => table.clearSelection() });
  const bulkUpdate = hooks.useBulkUpdate({ onSuccess: () => table.clearSelection() });

  const onDelete = (row) =>
    confirm({
      title: `Delete ${label.toLowerCase()}?`,
      message: <>“{row.name || row.title || row.id}” will be permanently removed. This cannot be undone.</>,
      confirmText: 'Delete',
      onConfirm: () => remove.mutateAsync(row.id),
    });

  const onBulkDelete = () =>
    confirm({
      title: `Delete ${table.selected.length} record(s)?`,
      message: 'Selected records will be permanently removed.',
      confirmText: 'Delete all',
      onConfirm: () => bulkRemove.mutateAsync(table.selected),
    });

  const allColumns = useMemo(
    () => [
      ...columns,
      ...(canManage || rowActions
        ? [
            {
              key: '_actions',
              header: '',
              className: 'w-12',
              render: (row) => (
                <RowActions
                  items={[
                    ...(rowActions ? rowActions(row) : []),
                    canManage && { label: 'Edit', icon: Pencil, onClick: () => setEditing(row) },
                    canManage && { label: 'Delete', icon: Trash2, danger: true, onClick: () => onDelete(row) },
                  ].filter(Boolean)}
                />
              ),
            },
          ]
        : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [columns, canManage, rowActions],
  );

  const csvCols = exportColumns || columns.filter((c) => c.key !== '_actions' && typeof c.header === 'string').map((c) => ({ label: c.header, key: c.key, value: c.csv }));
  const submit = async (values) => {
    const payload = toPayload(values, editing);
    if (editing === 'new') await create.mutateAsync(payload);
    else await update.mutateAsync({ id: editing.id, data: payload });
  };

  return (
    <div className="space-y-6">
      {!hideHeader && (
        <PageHeader
          title={title}
          description={description}
          actions={
            <>
              {headerActions}
              {canManage && (
                <Button icon={Plus} onClick={() => setEditing('new')}>
                  Add {label.toLowerCase()}
                </Button>
              )}
            </>
          }
        />
      )}
      {above}
      <Card className="overflow-hidden">
        <TableToolbar>
          <SearchInput value={table.search} onChange={table.setSearch} placeholder={searchPlaceholder || `Search ${title.toLowerCase()}…`} className="w-full lg:max-w-xs" />
          <div className="flex flex-1 flex-wrap items-center gap-2">
            {filters.map((f) => (
              <select key={f.key} value={table.filters[f.key] || 'all'} onChange={(e) => table.setFilter(f.key, e.target.value)} className="input h-10 w-auto min-w-[140px] pr-8" aria-label={f.label}>
                <option value="all">All {f.label.toLowerCase()}</option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ))}
            {table.hasActiveFilters && (
              <Button variant="ghost" size="sm" icon={FilterX} onClick={table.resetFilters}>
                Reset
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" icon={Download} onClick={() => exportToCsv(title.toLowerCase().replace(/\s+/g, '-'), table.all, csvCols)} disabled={!table.total}>
              CSV
            </Button>
            <Button variant="secondary" size="sm" icon={Printer} onClick={() => printElement(`print-${title}`, title)} disabled={!table.total}>
              Print
            </Button>
            {hideHeader && canManage && (
              <Button size="sm" icon={Plus} onClick={() => setEditing('new')}>
                Add {label.toLowerCase()}
              </Button>
            )}
          </div>
        </TableToolbar>
        {canManage && (
          <BulkBar count={table.selected.length} onClear={table.clearSelection}>
            {bulkStatus && (
              <>
                <Button size="xs" variant="secondary" icon={CheckCircle2} onClick={() => bulkUpdate.mutate({ ids: table.selected, patch: { status: 'active' } })}>
                  Activate
                </Button>
                <Button size="xs" variant="secondary" icon={XCircle} onClick={() => bulkUpdate.mutate({ ids: table.selected, patch: { status: 'inactive' } })}>
                  Deactivate
                </Button>
              </>
            )}
            <Button size="xs" variant="danger" icon={Trash2} onClick={onBulkDelete}>
              Delete
            </Button>
          </BulkBar>
        )}
        <div id={`print-${title}`}>
          <DataTable columns={allColumns} table={table} loading={!rowsOverride && list.isLoading} error={list.error} onRetry={list.refetch} selectable={canManage} onRowClick={onRowClick} />
        </div>
      </Card>

      <EntityFormModal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? `Add ${label.toLowerCase()}` : `Edit ${label.toLowerCase()}`}
        description={formDescription}
        schema={schema}
        fields={fields}
        size={formSize}
        defaultValues={editing === 'new' ? emptyValues : editing ? toForm(editing) : emptyValues}
        onSubmit={submit}
        loading={create.isPending || update.isPending}
      />
    </div>
  );
}
