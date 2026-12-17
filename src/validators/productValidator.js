import { body, query, param, validationResult } from 'express-validator';
import { VALID_CATEGORIES, VALID_STATUSES } from '../constants/product.js';

const SKU_PATTERN = /^[A-Z0-9-]{3,20}$/;

const nameValidator = body('name')
  .optional({ nullable: false })
  .trim()
  .notEmpty()
  .withMessage('name must be a non-empty string');

const skuValidator = body('sku')
  .optional({ nullable: false })
  .trim()
  .notEmpty()
  .withMessage('sku must be a non-empty string')
  .matches(SKU_PATTERN)
  .withMessage('sku must be 3-20 uppercase alphanumeric characters with hyphens only');

const categoryValidator = body('category')
  .optional()
  .isIn(VALID_CATEGORIES)
  .withMessage(`category must be one of: ${VALID_CATEGORIES.join(', ')}`);

const priceValidator = body('price')
  .optional()
  .isFloat({ gt: 0 })
  .withMessage('price must be a positive number')
  .custom((value) => {
    const str = String(value);
    if (str.includes('.') && str.split('.')[1].length > 2) {
      throw new Error('price must have up to 2 decimal places');
    }
    return true;
  });

const stockValidator = body('stock')
  .optional()
  .isInt({ min: 0 })
  .withMessage('stock must be a non-negative integer');

const statusValidator = body('status')
  .optional()
  .isIn(VALID_STATUSES)
  .withMessage(`status must be one of: ${VALID_STATUSES.join(', ')}`);

export const validateCreate = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('name is required and must be a non-empty string'),
  body('sku')
    .trim()
    .notEmpty()
    .withMessage('sku is required and must be a non-empty string')
    .matches(SKU_PATTERN)
    .withMessage('sku must be 3-20 uppercase alphanumeric characters with hyphens only'),
  categoryValidator,
  priceValidator,
  stockValidator,
  statusValidator,
];

export const validateUpdate = [
  nameValidator,
  skuValidator,
  categoryValidator,
  priceValidator,
  stockValidator,
  statusValidator,
];

export const validateFilters = [
  query('category')
    .optional()
    .isIn(VALID_CATEGORIES)
    .withMessage(`category must be one of: ${VALID_CATEGORIES.join(', ')}`),
  query('status')
    .optional()
    .isIn(VALID_STATUSES)
    .withMessage(`status must be one of: ${VALID_STATUSES.join(', ')}`),
  query('minPrice')
    .optional()
    .isFloat({ gt: 0 })
    .withMessage('minPrice must be a positive number'),
  query('maxPrice')
    .optional()
    .isFloat({ gt: 0 })
    .withMessage('maxPrice must be a positive number'),
  query('search')
    .optional()
    .isString()
    .withMessage('search must be a string'),
  query('inStock')
    .optional()
    .isIn(['true', 'false'])
    .withMessage('inStock must be true or false'),
];

const validateProductItem = (item, index) => {
  const errors = [];
  if (!item.name || typeof item.name !== 'string' || !item.name.trim()) {
    errors.push(`Product at index ${index}: name is required and must be a non-empty string`);
  }
  if (!item.sku || typeof item.sku !== 'string' || !item.sku.trim()) {
    errors.push(`Product at index ${index}: sku is required and must be a non-empty string`);
  } else if (!SKU_PATTERN.test(item.sku.trim())) {
    errors.push(`Product at index ${index}: sku must be 3-20 uppercase alphanumeric characters with hyphens only`);
  }
  if (item.category !== undefined && !VALID_CATEGORIES.includes(item.category)) {
    errors.push(`Product at index ${index}: category must be one of: ${VALID_CATEGORIES.join(', ')}`);
  }
  if (item.price !== undefined) {
    if (typeof item.price !== 'number' || item.price <= 0) {
      errors.push(`Product at index ${index}: price must be a positive number`);
    } else {
      const str = String(item.price);
      if (str.includes('.') && str.split('.')[1].length > 2) {
        errors.push(`Product at index ${index}: price must have up to 2 decimal places`);
      }
    }
  }
  if (item.stock !== undefined) {
    if (!Number.isInteger(item.stock) || item.stock < 0) {
      errors.push(`Product at index ${index}: stock must be a non-negative integer`);
    }
  }
  if (item.status !== undefined && !VALID_STATUSES.includes(item.status)) {
    errors.push(`Product at index ${index}: status must be one of: ${VALID_STATUSES.join(', ')}`);
  }
  return errors;
};

export const validateBulkCreate = [
  body('products')
    .isArray({ min: 1 })
    .withMessage('products must be a non-empty array')
    .custom((products) => {
      const allErrors = [];
      const skusInBatch = new Set();
      for (let i = 0; i < products.length; i++) {
        const itemErrors = validateProductItem(products[i], i);
        allErrors.push(...itemErrors);

        const sku = products[i]?.sku?.trim();
        if (sku) {
          if (skusInBatch.has(sku)) {
            allErrors.push(`Product at index ${i}: duplicate SKU in batch: ${sku}`);
          }
          skusInBatch.add(sku);
        }
      }
      if (allErrors.length > 0) {
        throw new Error(allErrors.join('; '));
      }
      return true;
    }),
];

export function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const details = errors.array().map((err) => err.msg);
    return res.status(400).json({
      success: false,
      data: null,
      error: {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        details,
      },
    });
  }
  next();
}