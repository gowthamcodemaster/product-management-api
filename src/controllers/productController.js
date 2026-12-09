import {
  createProduct,
  findAll,
  findById,
  findBySku,
  updateProduct,
  deleteProduct
} from '../models/product.js';

function createResponse(success, data, error = null) {
  const response = { success, data };
  if (error) {
    response.error = error;
  }
  return response;
}

export async function getProducts(req, res, next) {
  try {
    const filters = {
      category: req.query.category,
      status: req.query.status,
      minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
      maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
      search: req.query.search
    };

    Object.keys(filters).forEach(key => filters[key] === undefined && delete filters[key]);

    const products = findAll(filters);
    res.json(createResponse(true, products));
  } catch (err) {
    next(err);
  }
}

export async function getProductById(req, res, next) {
  try {
    const { id } = req.params;
    const product = findById(id);

    if (!product) {
      return res.status(404).json(createResponse(false, null, {
        message: 'Product not found',
        code: 'NOT_FOUND'
      }));
    }

    res.json(createResponse(true, product));
  } catch (err) {
    next(err);
  }
}

export async function createProductHandler(req, res, next) {
  try {
    const product = createProduct(req.body);
    res.status(201).json(createResponse(true, product));
  } catch (err) {
    if (err.statusCode === 400 || err.statusCode === 409) {
      return res.status(err.statusCode).json(createResponse(false, null, {
        message: err.message,
        code: err.statusCode === 409 ? 'CONFLICT' : 'VALIDATION_ERROR',
        details: err.details
      }));
    }
    next(err);
  }
}

export async function updateProductHandler(req, res, next) {
  try {
    const { id } = req.params;
    const product = updateProduct(id, req.body);

    if (!product) {
      return res.status(404).json(createResponse(false, null, {
        message: 'Product not found',
        code: 'NOT_FOUND'
      }));
    }

    res.json(createResponse(true, product));
  } catch (err) {
    if (err.statusCode === 400 || err.statusCode === 409) {
      return res.status(err.statusCode).json(createResponse(false, null, {
        message: err.message,
        code: err.statusCode === 409 ? 'CONFLICT' : 'VALIDATION_ERROR',
        details: err.details
      }));
    }
    next(err);
  }
}

export async function deleteProductHandler(req, res, next) {
  try {
    const { id } = req.params;
    const deleted = deleteProduct(id);

    if (!deleted) {
      return res.status(404).json(createResponse(false, null, {
        message: 'Product not found',
        code: 'NOT_FOUND'
      }));
    }

    res.json(createResponse(true, { message: 'Product deleted successfully' }));
  } catch (err) {
    next(err);
  }
}