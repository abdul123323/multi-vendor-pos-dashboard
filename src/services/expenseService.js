import { API_CONFIG } from '@/api/config';
import { AppError } from '@/api/errorHandler';
import { realExpenseService, realExpenseCategoryService } from './realApi';
import { createMockCrud } from './mock/createMockCrud';
import { db } from './mock/mockDb';

const expenseMock = createMockCrud('expenses', { prefix: 'exp', label: 'Expense' });

const expenseCategoryMock = createMockCrud('expenseCategories', {
  prefix: 'exc',
  label: 'Expense category',
  unique: ['name'],
  beforeRemove: (id) => {
    if (db.where('expenses', (e) => e.categoryId === id).length) throw new AppError('Category has expenses and cannot be deleted', { status: 422 });
  },
});

export const expenseService = API_CONFIG.useMock ? expenseMock : realExpenseService;
export const expenseCategoryService = API_CONFIG.useMock ? expenseCategoryMock : realExpenseCategoryService;
