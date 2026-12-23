import { API_CONFIG } from '@/api/config';
import { AppError } from '@/api/errorHandler';
import { realBranchService } from './realApi';
import { createMockCrud } from './mock/createMockCrud';
import { db } from './mock/mockDb';

const crud = createMockCrud('branches', {
  prefix: 'br',
  label: 'Branch',
  unique: ['code'],
  beforeRemove: (id) => {
    const br = db.find('branches', id);
    if (br?.isMain) throw new AppError('The main branch cannot be deleted', { status: 422 });
    const hasStock = db.where('products', (p) => Number(p.stock?.[id] || 0) > 0).length;
    if (hasStock) throw new AppError('Transfer or clear stock from this branch before deleting it', { status: 422 });
  },
});

const mock = { ...crud };

export const branchService = API_CONFIG.useMock ? mock : realBranchService;
