import { ProductStore, parseFilters } from '../models/ProductStore.js';
import { catchAsync } from '../middleware/catchAsync.js';

const store = new ProductStore();

function createResponse(success, data, error = null) {
  const response = { success, data };
  if (error) {
    response.error = error;
  }
  return response;
}

const getProducts = catchAsync(async (req, res) => {
  const filters = parseFilters(req.query);
  const products = store.findAll(filters);
  res.json(createResponse(true, products));
});

const getProductById = catchAsync(async (req, res) => {
  const { id } = req.params;
  const product = store.findById(id);

  if (!product) {
    return res.status(404).json(createResponse(false, null, {
      message: 'Product not found',
      code: 'NOT_FOUND'
    }));
  }

  res.json(createResponse(true, product));
});

const createProductHandler = catchAsync(async (req, res) => {
  const product = store.create(req.body);
  res.status(201).json(createResponse(true, product));
});

const createBulkHandler = catchAsync(async (req, res) => {
  const products = store.createBulk(req.body.products);
  res.status(201).json(createResponse(true, { products, count: products.length }));
});

const updateProductHandler = catchAsync(async (req, res) => {
  const { id } = req.params;
  const product = store.update(id, req.body);

  if (!product) {
    return res.status(404).json(createResponse(false, null, {
      message: 'Product not found',
      code: 'NOT_FOUND'
    }));
  }

  res.json(createResponse(true, product));
});

const deleteProductHandler = catchAsync(async (req, res) => {
  const { id } = req.params;
  const deleted = store.delete(id);

  if (!deleted) {
    return res.status(404).json(createResponse(false, null, {
      message: 'Product not found',
      code: 'NOT_FOUND'
    }));
  }

  res.json(createResponse(true, { message: 'Product deleted successfully' }));
});

const restoreProductHandler = catchAsync(async (req, res) => {
  const { id } = req.params;
  const restored = store.restore(id);

  if (!restored) {
    return res.status(404).json(createResponse(false, null, {
      message: 'Product not found',
      code: 'NOT_FOUND'
    }));
  }

  res.json(createResponse(true, { message: 'Product restored successfully' }));
});

export {
  getProducts,
  getProductById,
  createProductHandler,
  createBulkHandler,
  updateProductHandler,
  deleteProductHandler,
  restoreProductHandler,
  store
};