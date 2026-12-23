import { useAuthStore } from '@/store/authStore';
import { useLookups } from './useLookups';

/** Active branch (selected in the navbar), with its record */
export function useActiveBranch() {
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  const { branchMap } = useLookups();
  return { branchId: activeBranchId, branch: branchMap[activeBranchId] || null };
}
