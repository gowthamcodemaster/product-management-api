import { body, query, param, validationResult } from 'express-validator';
import { VALID_CATEGORIES, VALID_STATUSES } from '../constants/product.js';
import { hasMaxTwoDecimals } from '../utils/validation.js';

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
    if (!hasMaxTwoDecimals(value)) {
      throw new Error('price must have up to 2 decimal places');
    }
    return true;
  });

const requiredPriceValidator = body('price')
  .isFloat({ gt: 0 })
  .withMessage('price is required and must be a positive number')
  .custom((value) => {
    if (!hasMaxTwoDecimals(value)) {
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
  requiredPriceValidator,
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
    .isFloat({ gte: 0 })
    .withMessage('maxPrice must be a non-negative number'),
  query('search')
    .optional()
    .isString()
    .withMessage('search must be a string'),
  query('inStock')
    .optional()
    .isIn(['true', 'false'])
    .withMessage('inStock must be true or false'),
];

const STRUCTURAL_ERROR_PREFIX = '[STRUCTURAL] ';

export const validateBulkCreate = [
  body('products')
    .isArray({ min: 1 })
    .withMessage(`${STRUCTURAL_ERROR_PREFIX}products must be a non-empty array`)
    .custom((products) => {
      if (products.length > 100) {
        throw new Error(`${STRUCTURAL_ERROR_PREFIX}batch size exceeds maximum of 100 products`);
      }
      return true;
    }),
];

function isStructuralError(details) {
  return details.some(d => d.startsWith(STRUCTURAL_ERROR_PREFIX));
}

function createValidationErrorResponse(details) {
  const statusCode = isStructuralError(details) ? 400 : 422;
  const code = statusCode === 400 ? 'BAD_REQUEST' : 'VALIDATION_ERROR';
  return { statusCode, code, details };
}

export function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const details = errors.array().map((err) => err.msg);
    const { statusCode, code, details: errorDetails } = createValidationErrorResponse(details);
    return res.status(statusCode).json({
      success: false,
      data: null,
      error: {
        message: 'Validation failed',
        code,
        details: errorDetails,
      },
    });
  }
  next();
}

// Re-export same handler for bulk endpoint (identical logic)
export const handleBulkValidationErrors = handleValidationErrors;