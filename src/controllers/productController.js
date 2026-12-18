/**
 * Product Controller
 * Handles all product-related HTTP request logic for the Product Management API.
 * Each handler is wrapped with catchAsync for consistent error handling.
 * @module controllers/productController
 */
import { ProductStore, parseFilters } from "../models/ProductStore.js";
import { catchAsync } from "../middleware/catchAsync.js";

/** In-memory product store instance (shared across handlers) */
export const store = new ProductStore();

/** Allowed fields for product creation */
const CREATE_FIELDS = [
  "name",
  "sku",
  "description",
  "category",
  "price",
  "stock",
  "status",
];

/** Allowed fields for product update (same as create, but all optional) */
const UPDATE_FIELDS = [
  "name",
  "sku",
  "description",
  "category",
  "price",
  "stock",
  "status",
];

/**
 * Creates a standardized API response envelope.
 * @param {boolean} success - Whether the request succeeded
 * @param {*} data - Response payload (null for errors)
 * @param {Object|null} error - Error object with message, code, and optional details
 * @returns {Object} Formatted response
 */
function createResponse(success, data, error = null) {
  const response = { success, data };
  if (error) {
    response.error = error;
  }
  return response;
}

/**
 * GET /products - List products with optional filters
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 * @returns {Promise<void>}
 */
const getProducts = catchAsync(async (req, res) => {
  const filters = parseFilters(req.query);
  const products = store.findAll(filters);
  res.json(createResponse(true, products));
});

/**
 * GET /products/:id - Get a single product by ID
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 * @returns {Promise<void>}
 */
const getProductById = catchAsync(async (req, res) => {
  const { id } = req.params;
  const product = store.findById(id);

  if (!product) {
    return res.status(404).json(
      createResponse(false, null, {
        message: "Product not found",
        code: "NOT_FOUND",
      }),
    );
  }

  res.json(createResponse(true, product));
});

/**
 * POST /products - Create a new product
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 * @returns {Promise<void>}
 */
const createProductHandler = catchAsync(async (req, res) => {
  const input = Object.fromEntries(
    CREATE_FIELDS.map((key) => [key, req.body[key]]).filter(
      ([, value]) => value !== undefined,
    ),
  );
  const product = store.create(input);
  res.status(201).json(createResponse(true, product));
});

/**
 * POST /products/bulk - Create multiple products
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 * @returns {Promise<void>}
 */
const createBulkHandler = catchAsync(async (req, res) => {
  const { products } = req.body;
  const createdProducts = store.createBulk(products);
  res
    .status(201)
    .json(
      createResponse(true, {
        created: createdProducts.length,
        products: createdProducts,
      }),
    );
});

/**
 * PATCH /products/:id - Partially update a product
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 * @returns {Promise<void>}
 */
const updateProductHandler = catchAsync(async (req, res) => {
  const { id } = req.params;
  const input = Object.fromEntries(
    UPDATE_FIELDS.map((key) => [key, req.body[key]]).filter(
      ([, value]) => value !== undefined,
    ),
  );
  const product = store.update(id, input);

  if (!product) {
    return res.status(404).json(
      createResponse(false, null, {
        message: "Product not found",
        code: "NOT_FOUND",
      }),
    );
  }

  res.json(createResponse(true, product));
});

/**
 * DELETE /products/:id - Soft-delete (archive) a product
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 * @returns {Promise<void>}
 */
const deleteProductHandler = catchAsync(async (req, res) => {
  const { id } = req.params;
  const deleted = store.delete(id);

  if (!deleted) {
    return res.status(404).json(
      createResponse(false, null, {
        message: "Product not found",
        code: "NOT_FOUND",
      }),
    );
  }

  res.json(createResponse(true, { message: "Product deleted successfully" }));
});

/**
 * DELETE /products/:id/restore - Restore an archived product
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 * @returns {Promise<void>}
 */
const restoreProductHandler = catchAsync(async (req, res) => {
  const { id } = req.params;
  const restored = store.restore(id);

  if (!restored) {
    return res.status(404).json(
      createResponse(false, null, {
        message: "Product not found or not archived",
        code: "NOT_FOUND",
      }),
    );
  }

  res.json(createResponse(true, { message: "Product restored successfully" }));
});

export {
  getProducts,
  getProductById,
  createProductHandler,
  createBulkHandler,
  updateProductHandler,
  deleteProductHandler,
  restoreProductHandler,
};
