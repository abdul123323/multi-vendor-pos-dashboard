import { useMemo, useState, useCallback } from 'react';
import { processList } from '@/utils/helpers';

/**
 * Client-side table state: search, filters, sorting, pagination and row
 * selection. When the backend supports server-side pagination, pass the
 * same state object to the query hook instead of processing locally.
 */
export function useTableState(items = [], { searchKeys = [], initialSort = null, initialDir = 'asc', pageSize: initialPageSize = 10, filterFn } = {}) {
  const [search, setSearchRaw] = useState('');
  const [filters, setFilters] = useState({});
  const [sortBy, setSortBy] = useState(initialSort);
  const [sortDir, setSortDir] = useState(initialDir);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [selected, setSelected] = useState([]);

  const source = useMemo(() => (filterFn ? items.filter(filterFn) : items), [items, filterFn]);
  const result = useMemo(
    () => processList(source, { search, searchKeys, filters, sortBy, sortDir, page, pageSize }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [source, search, filters, sortBy, sortDir, page, pageSize],
  );

  const setSearch = useCallback((v) => {
    setSearchRaw(v);
    setPage(1);
  }, []);
  const setFilter = useCallback((key, value) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  }, []);
  const resetFilters = useCallback(() => {
    setFilters({});
    setSearchRaw('');
    setPage(1);
  }, []);
  const toggleSort = useCallback(
    (key) => {
      if (sortBy === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
      else {
        setSortBy(key);
        setSortDir('asc');
      }
    },
    [sortBy],
  );
  const toggleSelect = useCallback((id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])), []);
  const toggleSelectAll = useCallback(() => {
    const ids = result.rows.map((r) => r.id);
    setSelected((s) => (ids.every((id) => s.includes(id)) ? s.filter((id) => !ids.includes(id)) : [...new Set([...s, ...ids])]));
  }, [result.rows]);

  return {
    ...result,
    search, setSearch, filters, setFilter, resetFilters,
    sortBy, sortDir, toggleSort,
    setPage, pageSize, setPageSize: (n) => { setPageSize(n); setPage(1); },
    selected, setSelected, toggleSelect, toggleSelectAll, clearSelection: () => setSelected([]),
    hasActiveFilters: !!search || Object.values(filters).some((v) => v && v !== 'all'),
  };
}
