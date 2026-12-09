import { v4 as uuidv4 } from 'uuid';

const VALID_CATEGORIES = ['electronics', 'clothing', 'food', 'books', 'other'];
const VALID_STATUSES = ['active', 'inactive', 'discontinued'];

const products = new Map();

function validateProduct(data, isUpdate = false) {
  const errors = [];

  if (!isUpdate) {
    if (!data.name || typeof data.name !== 'string' || data.name.trim() === '') {
      errors.push('name is required and must be a non-empty string');
    }
    if (!data.sku || typeof data.sku !== 'string' || data.sku.trim() === '') {
      errors.push('sku is required and must be a non-empty string');
    }
  } else {
    if (data.name !== undefined && (typeof data.name !== 'string' || data.name.trim() === '')) {
      errors.push('name must be a non-empty string');
    }
    if (data.sku !== undefined && (typeof data.sku !== 'string' || data.sku.trim() === '')) {
      errors.push('sku must be a non-empty string');
    }
  }

  if (data.category !== undefined && !VALID_CATEGORIES.includes(data.category)) {
    errors.push(`category must be one of: ${VALID_CATEGORIES.join(', ')}`);
  }

  if (data.price !== undefined) {
    if (typeof data.price !== 'number' || data.price <= 0) {
      errors.push('price must be a positive number');
    } else if (!Number.isInteger(Math.round(data.price * 100))) {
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

function createProduct(data) {
  const errors = validateProduct(data);
  if (errors.length > 0) {
    const error = new Error('Validation failed');
    error.statusCode = 400;
    error.details = errors;
    throw error;
  }

  const sku = data.sku.trim();
  for (const product of products.values()) {
    if (product.sku === sku) {
      const error = new Error('SKU already exists');
      error.statusCode = 409;
      throw error;
    }
  }

  const description = data.description && typeof data.description === 'string' ? data.description.trim() : '';

  const product = {
    id: uuidv4(),
    name: data.name.trim(),
    sku,
    description,
    category: data.category || 'other',
    price: data.price,
    stock: data.stock !== undefined ? data.stock : 0,
    status: data.status || 'active',
    createdAt: new Date()
  };

  products.set(product.id, product);
  return product;
}

function findAll(filters = {}) {
  let result = Array.from(products.values());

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

  return result;
}

function findById(id) {
  return products.get(id) || null;
}

function findBySku(sku) {
  for (const product of products.values()) {
    if (product.sku === sku) {
      return product;
    }
  }
  return null;
}

function updateProduct(id, patch) {
  const product = products.get(id);
  if (!product) {
    return null;
  }

  const errors = validateProduct(patch, true);
  if (errors.length > 0) {
    const error = new Error('Validation failed');
    error.statusCode = 400;
    error.details = errors;
    throw error;
  }

  if (patch.sku !== undefined) {
    const newSku = patch.sku.trim();
    for (const p of products.values()) {
      if (p.id !== id && p.sku === newSku) {
        const error = new Error('SKU already exists');
        error.statusCode = 409;
        throw error;
      }
    }
  }

  const name = patch.name !== undefined && typeof patch.name === 'string' ? patch.name.trim() : product.name;
  const sku = patch.sku !== undefined && typeof patch.sku === 'string' ? patch.sku.trim() : product.sku;
  const description = patch.description !== undefined && typeof patch.description === 'string' ? patch.description.trim() : product.description;

  const updated = {
    ...product,
    ...patch,
    name,
    sku,
    description,
    id: product.id,
    createdAt: product.createdAt
  };

  products.set(id, updated);
  return updated;
}

function deleteProduct(id) {
  const product = products.get(id);
  if (!product) {
    return false;
  }
  products.delete(id);
  return true;
}

function clearAll() {
  products.clear();
}

export {
  createProduct,
  findAll,
  findById,
  findBySku,
  updateProduct,
  deleteProduct,
  clearAll,
  VALID_CATEGORIES,
  VALID_STATUSES
};