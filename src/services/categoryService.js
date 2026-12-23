import { API_CONFIG } from '@/api/config';
import { AppError } from '@/api/errorHandler';
import { realCategoryService, realBrandService } from './realApi';
import { createMockCrud } from './mock/createMockCrud';
import { db } from './mock/mockDb';

const categoryMock = createMockCrud('categories', {
  prefix: 'cat',
  label: 'Category',
  beforeRemove: (id) => {
    if (db.where('categories', (c) => c.parentId === id).length) throw new AppError('Delete its subcategories first', { status: 422 });
    if (db.where('products', (p) => p.categoryId === id || p.subcategoryId === id).length) {
      throw new AppError('This category is used by products and cannot be deleted', { status: 422 });
    }
  },
});

const brandMock = createMockCrud('brands', {
  prefix: 'brd',
  label: 'Brand',
  unique: ['name'],
  beforeRemove: (id) => {
    if (db.where('products', (p) => p.brandId === id).length) throw new AppError('This brand is used by products and cannot be deleted', { status: 422 });
  },
});

export const categoryService = API_CONFIG.useMock ? categoryMock : realCategoryService;
export const brandService = API_CONFIG.useMock ? brandMock : realBrandService;
