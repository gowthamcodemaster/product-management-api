import { v4 as uuidv4 } from 'uuid';
import {
  VALID_CATEGORIES,
  VALID_STATUSES,
  DEFAULT_CATEGORY,
  DEFAULT_STATUS
} from '../constants/product.js';
import { hasMaxTwoDecimals } from '../utils/validation.js';

const SKU_PATTERN = /^[A-Z0-9-]{3,20}$/;

//conversion and validation functions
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

const toPublicProduct = (product) => {
  const { archivedAt, ...publicProduct } = product;
  return publicProduct;
};

function validateProduct(data, isUpdate = false) {
  const errors = [];

  if (!isUpdate) {
    if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
      errors.push('name is required and must be a non-empty string');
    }
    if (!data.sku || typeof data.sku !== 'string' || !data.sku.trim()) {
      errors.push('sku is required and must be a non-empty string');
    } else if (!SKU_PATTERN.test(data.sku.trim())) {
      errors.push('sku must be 3-20 uppercase alphanumeric characters with hyphens only');
    }
    if (typeof data.price !== 'number' || data.price <= 0) {
      errors.push('price is required and must be a positive number');
    } else if (!hasMaxTwoDecimals(data.price)) {
      errors.push('price must have up to 2 decimal places');
    }
  } else {
    if (data.name !== undefined && (!data.name || typeof data.name !== 'string' || !data.name.trim())) {
      errors.push('name must be a non-empty string');
    }
    if (data.sku !== undefined) {
      if (!data.sku || typeof data.sku !== 'string' || !data.sku.trim()) {
        errors.push('sku must be a non-empty string');
      } else if (!SKU_PATTERN.test(data.sku.trim())) {
        errors.push('sku must be 3-20 uppercase alphanumeric characters with hyphens only');
      }
    }
    if (data.price !== undefined) {
      if (typeof data.price !== 'number' || data.price <= 0) {
        errors.push('price must be a positive number');
      } else if (!hasMaxTwoDecimals(data.price)) {
        errors.push('price must have up to 2 decimal places');
      }
    }
  }

  if (data.category !== undefined && !VALID_CATEGORIES.includes(data.category)) {
    errors.push(`category must be one of: ${VALID_CATEGORIES.join(', ')}`);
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

/**
 * Applies a partial update to a product, preserving immutable fields.
 * @param {Object} product - The existing product
 * @param {Object} patch - The partial update data
 * @returns {Object} Updated product with merged fields
 */
function applyPatch(product, patch) {
  const trimmedName = trimIfString(patch.name);
  const trimmedSku = trimIfString(patch.sku);
  const trimmedDescription = trimIfString(patch.description);

  const name = patch.name !== undefined ? (trimmedName !== undefined ? trimmedName : product.name) : product.name;
  const sku = patch.sku !== undefined ? (trimmedSku !== undefined ? trimmedSku : product.sku) : product.sku;
  const description = patch.description !== undefined ? (trimmedDescription !== undefined ? trimmedDescription : '') : product.description;

  // Explicitly pick only known product fields to prevent mass assignment
  return {
    ...product,
    name,
    sku,
    description,
    id: product.id,
    createdAt: product.createdAt,
    price: patch.price !== undefined ? patch.price : product.price,
    stock: patch.stock !== undefined ? patch.stock : product.stock,
    category: patch.category !== undefined ? patch.category : product.category,
    status: patch.status !== undefined ? patch.status : product.status,
    archivedAt: product.archivedAt,
  };
}

/**
 * Creates a new product in the store.
 * @param {Object} data - Product data (already validated by middleware)
 * @returns {Object} Created product
 * @throws {Error} With statusCode 409 if SKU exists, 422 if validation fails
 */
export class ProductStore {
  constructor() {
    this._products = new Map();
    this._skuIndex = new Map();
    this._categoryIndex = new Map();
    this._statusIndex = new Map();
  }

  _addToIndexes(product) {
    this._addToCategoryIndex(product);
    this._addToStatusIndex(product);
  }

  _removeFromIndexes(product) {
    this._removeFromCategoryIndex(product);
    this._removeFromStatusIndex(product);
  }

  _addToCategoryIndex(product) {
    const categorySet = this._categoryIndex.get(product.category);
    if (categorySet) {
      categorySet.add(product.id);
    } else {
      this._categoryIndex.set(product.category, new Set([product.id]));
    }
  }

  _removeFromCategoryIndex(product) {
    const categorySet = this._categoryIndex.get(product.category);
    if (categorySet) {
      categorySet.delete(product.id);
      if (categorySet.size === 0) {
        this._categoryIndex.delete(product.category);
      }
    }
  }

  _addToStatusIndex(product) {
    const statusSet = this._statusIndex.get(product.status);
    if (statusSet) {
      statusSet.add(product.id);
    } else {
      this._statusIndex.set(product.status, new Set([product.id]));
    }
  }

  _removeFromStatusIndex(product) {
    const statusSet = this._statusIndex.get(product.status);
    if (statusSet) {
      statusSet.delete(product.id);
      if (statusSet.size === 0) {
        this._statusIndex.delete(product.status);
      }
    }
  }

  //CRUD operations

  create(data) {
    const errors = validateProduct(data, false);
    if (errors.length > 0) {
      const error = new Error('Validation failed');
      error.statusCode = 422;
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
    this._addToIndexes(product);
    return toPublicProduct(product);
  }

  findAll(filters = {}) {
    let candidateIds;

    if (filters.category && filters.status) {
      const categoryIds = this._categoryIndex.get(filters.category) || new Set();
      const statusIds = this._statusIndex.get(filters.status) || new Set();
      candidateIds = new Set([...categoryIds].filter(id => statusIds.has(id)));
    } else if (filters.category) {
      candidateIds = this._categoryIndex.get(filters.category) || new Set();
    } else if (filters.status) {
      candidateIds = this._statusIndex.get(filters.status) || new Set();
    } else {
      candidateIds = new Set(
        Array.from(this._products.values())
          .filter(p => p.archivedAt === null)
          .map(p => p.id)
      );
    }

    let result = Array.from(candidateIds)
      .map(id => this._products.get(id))
      .filter(p => p && p.archivedAt === null);

    if (filters.minPrice !== undefined) {
      result = result.filter(p => p.price > filters.minPrice);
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

    return result.map(p => toPublicProduct(p));
  }

  findById(id) {
    const product = this._products.get(id);
    if (!product || product.archivedAt !== null) return null;
    return toPublicProduct(product);
  }

  findBySku(sku) {
    const id = this._skuIndex.get(sku.trim());
    if (!id) return null;
    const product = this._products.get(id);
    return product ? toPublicProduct(product) : null;
  }

  update(id, patch) {
    const product = this._products.get(id);
    if (!product || product.archivedAt !== null) return null;

    const errors = validateProduct(patch, true);
    if (errors.length > 0) {
      const error = new Error('Validation failed');
      error.statusCode = 422;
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

    const categoryChanged = patch.category !== undefined && patch.category !== product.category;
    const statusChanged = patch.status !== undefined && patch.status !== product.status;

    const updated = applyPatch(product, patch);
    this._products.set(id, updated);

    if (patch.sku !== undefined && patch.sku.trim() !== product.sku) {
      this._skuIndex.delete(product.sku);
      this._skuIndex.set(updated.sku, id);
    }

    if (categoryChanged) {
      this._removeFromCategoryIndex(product);
      this._addToCategoryIndex(updated);
    }
    if (statusChanged) {
      this._removeFromStatusIndex(product);
      this._addToStatusIndex(updated);
    }

    return toPublicProduct(updated);
  }

  delete(id) {
    const product = this._products.get(id);
    if (!product || product.archivedAt !== null) return false;
    this._removeFromIndexes(product);
    product.archivedAt = new Date();
    this._products.set(id, product);
    return true;
  }

  restore(id) {
    const product = this._products.get(id);
    if (!product || product.archivedAt === null) return false;
    product.archivedAt = null;
    this._products.set(id, product);
    this._addToIndexes(product);
    return true;
  }

  /**
   * Creates multiple products atomically.
   * @param {Array<Object>} productsData - Array of product data (structural validation done by middleware; per-item validation done here)
   * @returns {Array<Object>} Array of created products
   * @throws {Error} With statusCode 400 for structural errors, 422 for validation/business rule errors
   */
  createBulk(productsData) {
    if (!Array.isArray(productsData) || productsData.length === 0) {
      const error = new Error('products must be a non-empty array');
      error.statusCode = 400;
      throw error;
    }
    if (productsData.length > 100) {
      const error = new Error('batch size exceeds maximum of 100 products');
      error.statusCode = 400;
      throw error;
    }

    const allErrors = [];
    const skusInBatch = new Set();

    for (let i = 0; i < productsData.length; i++) {
      const data = productsData[i];

      // Guard: each item must be a plain object
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        allErrors.push({ index: i, errors: ['each product must be an object'] });
        continue;
      }

      // Reuse validateProduct for field validation (defense in depth)
      const errors = validateProduct(data, false);

      if (errors.length > 0) {
        allErrors.push({ index: i, errors });
      } else {
        // Only process SKU checks if field validation passed
        const sku = data.sku.trim();
        if (skusInBatch.has(sku)) {
          allErrors.push({ index: i, errors: [`duplicate SKU in batch: ${sku}`] });
        }
        skusInBatch.add(sku);
        if (this._skuIndex.has(sku)) {
          allErrors.push({ index: i, errors: [`SKU already exists: ${sku}`] });
        }
      }
    }

    if (allErrors.length > 0) {
      const error = new Error('Validation failed');
      error.statusCode = 422;
      error.details = allErrors.map(e => `Product at index ${e.index}: ${e.errors.join(', ')}`);
      throw error;
    }

    const createdProducts = [];
    for (const data of productsData) {
      // Explicitly pick only allowed fields to prevent mass assignment
      const { name, sku, description, category, price, stock, status } = data;
      const product = {
        id: uuidv4(),
        name: name.trim(),
        sku: sku.trim(),
        description: (description && typeof description === 'string') ? description.trim() : '',
        category: category !== undefined ? category : DEFAULT_CATEGORY,
        price,
        stock: stock !== undefined ? stock : 0,
        status: status !== undefined ? status : DEFAULT_STATUS,
        createdAt: new Date(),
        archivedAt: null
      };

      this._products.set(product.id, product);
      this._skuIndex.set(product.sku, product.id);
      this._addToIndexes(product);
      createdProducts.push(toPublicProduct(product));
    }

    return createdProducts;
  }

  clear() {
    this._products.clear();
    this._skuIndex.clear();
    this._categoryIndex.clear();
    this._statusIndex.clear();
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