import { useMemo } from 'react';
import { branchHooks, brandHooks, categoryHooks, customerHooks, supplierHooks, expenseCategoryHooks, useSettings } from './useData';
import { useAuthStore } from '@/store/authStore';
import { formatMoney } from '@/utils/helpers';

/** Commonly needed reference data, as maps and select options */
export function useLookups() {
  const branches = branchHooks.useList();
  const categories = categoryHooks.useList();
  const brands = brandHooks.useList();
  return useMemo(() => {
    const b = branches.data || [];
    const c = categories.data || [];
    const br = brands.data || [];
    return {
      branches: b,
      categories: c,
      brands: br,
      branchMap: Object.fromEntries(b.map((x) => [x.id, x])),
      categoryMap: Object.fromEntries(c.map((x) => [x.id, x])),
      brandMap: Object.fromEntries(br.map((x) => [x.id, x])),
      branchOptions: b.filter((x) => x.status === 'active').map((x) => ({ value: x.id, label: x.name })),
      categoryOptions: c.filter((x) => !x.parentId).map((x) => ({ value: x.id, label: x.name })),
      subcategoryOptions: (parentId) => c.filter((x) => x.parentId === parentId).map((x) => ({ value: x.id, label: x.name })),
      brandOptions: br.map((x) => ({ value: x.id, label: x.name })),
      isLoading: branches.isLoading || categories.isLoading || brands.isLoading,
    };
  }, [branches.data, categories.data, brands.data, branches.isLoading, categories.isLoading, brands.isLoading]);
}

export const useCustomerOptions = () => {
  const { data = [] } = customerHooks.useList();
  return data.map((c) => ({ value: c.id, label: `${c.name}${c.phone ? ` · ${c.phone}` : ''}` }));
};
export const useSupplierOptions = () => {
  const { data = [] } = supplierHooks.useList();
  return data.filter((s) => s.status === 'active').map((s) => ({ value: s.id, label: s.name }));
};
export const useExpenseCategoryOptions = () => {
  const { data = [] } = expenseCategoryHooks.useList();
  return data.map((c) => ({ value: c.id, label: c.name }));
};

/** Currency formatter bound to the current business's currency */
export function useMoney() {
  const currency = useAuthStore((s) => s.business?.currency) || 'USD';
  return useMemo(() => {
    const fn = (v) => formatMoney(v, currency);
    fn.currency = currency;
    return fn;
  }, [currency]);
}

/** Default tax rate: product override → settings default → business rate */
export function useTaxRate() {
  const { data: settings } = useSettings();
  const business = useAuthStore((s) => s.business);
  return (product) => product?.taxRate ?? settings?.tax?.defaultRate ?? business?.taxRate ?? 0;
}

export function useBusinessType() {
  return useAuthStore((s) => s.business?.type) || 'general';
}
