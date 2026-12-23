import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

/** Invalidate several query-key roots at once */
export function useInvalidate() {
  const qc = useQueryClient();
  return (keys) => Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: [k] })));
}

/**
 * Generic mutation wrapper: runs fn, invalidates keys, shows a success toast.
 * Errors are toasted globally by the MutationCache (src/api/queryClient.js).
 */
export function useAppMutation(fn, { invalidate = [], success, onSuccess, ...rest } = {}) {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: fn,
    ...rest,
    onSuccess: async (data, vars, ctx) => {
      await inv(invalidate);
      if (success) toast.success(typeof success === 'function' ? success(data, vars) : success);
      onSuccess?.(data, vars, ctx);
    },
  });
}

/**
 * Factory producing standard list/get/create/update/remove hooks for a
 * service that follows the CRUD contract { list, get, create, update, remove, bulkRemove?, bulkUpdate? }.
 */
export function createCrudHooks(key, service, { label = 'Record', related = [] } = {}) {
  const keys = [key, ...related];
  return {
    useList: (options = {}) => useQuery({ queryKey: [key, 'list'], queryFn: () => service.list(), ...options }),
    useGet: (id, options = {}) => useQuery({ queryKey: [key, 'detail', id], queryFn: () => service.get(id), enabled: !!id, ...options }),
    useCreate: (opts = {}) => useAppMutation((data) => service.create(data), { invalidate: keys, success: `${label} created`, ...opts }),
    useUpdate: (opts = {}) => useAppMutation(({ id, data }) => service.update(id, data), { invalidate: keys, success: `${label} updated`, ...opts }),
    useRemove: (opts = {}) => useAppMutation((id) => service.remove(id), { invalidate: keys, success: `${label} deleted`, ...opts }),
    useBulkRemove: (opts = {}) => useAppMutation((ids) => service.bulkRemove(ids), { invalidate: keys, success: (_d, ids) => `${ids.length} ${label.toLowerCase()}(s) deleted`, ...opts }),
    useBulkUpdate: (opts = {}) => useAppMutation(({ ids, patch }) => service.bulkUpdate(ids, patch), { invalidate: keys, success: (_d, v) => `${v.ids.length} ${label.toLowerCase()}(s) updated`, ...opts }),
  };
}
