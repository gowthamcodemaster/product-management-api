import { v4 as uuidv4 } from 'uuid';
import {
  VALID_CATEGORIES,
  VALID_STATUSES,
  DEFAULT_CATEGORY,
  DEFAULT_STATUS
} from '../constants/product.js';

const toNumber = (value) => {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  return Number.isNaN(n) ? undefined : n;
};

const toInteger = (value) => {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  return Number.isInteger(n) ? n : undefined;
};

const toBoolean = (value) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.toLowerCase() === 'true';
  return Boolean(value);
};

const trimIfString = (value) => {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

const hasMaxTwoDecimals = (value) => {
  const str = value.toFixed(10).replace(/\.?0+$/, '');
  const decimalIndex = str.indexOf('.');
  if (decimalIndex === -1) return true;
  return str.length - decimalIndex - 1 <= 2;
};

function validateProduct(data, isUpdate = false) {
  const errors = [];

  if (!isUpdate) {
    if (!data.name) errors.push('name is required and must be a non-empty string');
    if (!data.sku) errors.push('sku is required and must be a non-empty string');
  } else {
    if (data.name !== undefined && !data.name) errors.push('name must be a non-empty string');
    if (data.sku !== undefined && !data.sku) errors.push('sku must be a non-empty string');
  }

  if (data.category !== undefined && !VALID_CATEGORIES.includes(data.category)) {
    errors.push(`category must be one of: ${VALID_CATEGORIES.join(', ')}`);
  }

  if (data.price !== undefined) {
    if (typeof data.price !== 'number' || data.price <= 0) {
      errors.push('price must be a positive number');
    } else if (!hasMaxTwoDecimals(data.price)) {
      errors.push('price must have up to 2 decimal places');
    }
  }

  if (data.stock !== undefined) {
    if (!Number.isInteger(data.stock) || data.stock < 0) {
      errors.push('stock must be a non-negative integer');
    }
  }

  if (data.status !== undefined && !VALID_STATUSES.includes(data.status)) {
    errors.push(`status must be one of: ${VALID_STATUSES.join(', ')}`);
  }

  return errors;
}

function applyPatch(product, patch) {
  const trimmedName = trimIfString(patch.name);
  const trimmedSku = trimIfString(patch.sku);
  const trimmedDescription = trimIfString(patch.description);

  const name = patch.name !== undefined ? (trimmedName !== undefined ? trimmedName : product.name) : product.name;
  const sku = patch.sku !== undefined ? (trimmedSku !== undefined ? trimmedSku : product.sku) : product.sku;
  const description = patch.description !== undefined ? (trimmedDescription !== undefined ? trimmedDescription : '') : product.description;

  return {
    ...product,
    ...patch,
    name,
    sku,
    description,
    id: product.id,
    createdAt: product.createdAt,
    price: patch.price !== undefined ? patch.price : product.price,
    stock: patch.stock !== undefined ? patch.stock : product.stock,
    category: patch.category !== undefined ? patch.category : product.category,
    status: patch.status !== undefined ? patch.status : product.status,
  };
}

export class ProductStore {
  constructor() {
    this._products = new Map();
    this._skuIndex = new Map();
  }

  create(data) {
    const errors = validateProduct(data);
    if (errors.length > 0) {
      const error = new Error('Validation failed');
      error.statusCode = 400;
      error.details = errors;
      throw error;
    }

    const sku = data.sku.trim();
    if (this._skuIndex.has(sku)) {
      const error = new Error('SKU already exists');
      error.statusCode = 409;
      throw error;
    }

    const product = {
      id: uuidv4(),
      name: data.name.trim(),
      sku,
      description: (data.description && typeof data.description === 'string') ? data.description.trim() : '',
      category: data.category !== undefined ? data.category : DEFAULT_CATEGORY,
      price: data.price,
      stock: data.stock !== undefined ? data.stock : 0,
      status: data.status !== undefined ? data.status : DEFAULT_STATUS,
      createdAt: new Date(),
      archivedAt: null
    };

    this._products.set(product.id, product);
    this._skuIndex.set(product.sku, product.id);
    return { ...product };
  }

  findAll(filters = {}) {
    let result = Array.from(this._products.values()).filter(p => p.archivedAt === null);

    if (filters.category) {
      result = result.filter(p => p.category === filters.category);
    }
    if (filters.status) {
      result = result.filter(p => p.status === filters.status);
    }
    if (filters.minPrice !== undefined) {
      result = result.filter(p => p.price >= filters.minPrice);
    }
    if (filters.maxPrice !== undefined) {
      result = result.filter(p => p.price <= filters.maxPrice);
    }
    if (filters.search) {
      const search = filters.search.toLowerCase();
      result = result.filter(p =>
        p.name.toLowerCase().includes(search) ||
        p.sku.toLowerCase().includes(search) ||
        p.description.toLowerCase().includes(search)
      );
    }
    if (filters.inStock !== undefined) {
      result = result.filter(p => filters.inStock ? p.stock > 0 : p.stock === 0);
    }

    return result.map(p => ({ ...p }));
  }

  findById(id) {
    const product = this._products.get(id);
    if (!product || product.archivedAt !== null) return null;
    return { ...product };
  }

  findBySku(sku) {
    const id = this._skuIndex.get(sku.trim());
    if (!id) return null;
    const product = this._products.get(id);
    return product ? { ...product } : null;
  }

  update(id, patch) {
    const product = this._products.get(id);
    if (!product || product.archivedAt !== null) return null;

    const errors = validateProduct(patch, true);
    if (errors.length > 0) {
      const error = new Error('Validation failed');
      error.statusCode = 400;
      error.details = errors;
      throw error;
    }

    if (patch.sku !== undefined) {
      const newSku = patch.sku.trim();
      const existingId = this._skuIndex.get(newSku);
      if (existingId && existingId !== id) {
        const error = new Error('SKU already exists');
        error.statusCode = 409;
        throw error;
      }
    }

    const updated = applyPatch(product, patch);
    this._products.set(id, updated);

    if (patch.sku !== undefined && patch.sku.trim() !== product.sku) {
      this._skuIndex.delete(product.sku);
      this._skuIndex.set(updated.sku, id);
    }

    return { ...updated };
  }

  delete(id) {
    const product = this._products.get(id);
    if (!product || product.archivedAt !== null) return false;
    product.archivedAt = new Date();
    this._products.set(id, product);
    return true;
  }

  restore(id) {
    const product = this._products.get(id);
    if (!product || product.archivedAt === null) return false;
    product.archivedAt = null;
    this._products.set(id, product);
    return true;
  }

  clear() {
    this._products.clear();
    this._skuIndex.clear();
  }

  get size() {
    return this._products.size;
  }
}

export const parseFilters = (query) => ({
  category: query.category,
  status: query.status,
  minPrice: toNumber(query.minPrice),
  maxPrice: toNumber(query.maxPrice),
  search: trimIfString(query.search),
  inStock: toBoolean(query.inStock)
});