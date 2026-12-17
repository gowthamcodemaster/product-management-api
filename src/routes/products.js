import { Router } from 'express';
import {
  getProducts,
  getProductById,
  createProductHandler,
  createBulkHandler,
  updateProductHandler,
  deleteProductHandler,
  restoreProductHandler
} from '../controllers/productController.js';
import {
  validateCreate,
  validateUpdate,
  validateFilters,
  validateBulkCreate,
  handleValidationErrors,
  handleBulkValidationErrors
} from '../validators/productValidator.js';

const router = Router();

router.get('/', validateFilters, handleValidationErrors, getProducts);
router.get('/:id', getProductById);
router.post('/', validateCreate, handleValidationErrors, createProductHandler);
router.post('/bulk', validateBulkCreate, handleBulkValidationErrors, createBulkHandler);
router.patch('/:id', validateUpdate, handleValidationErrors, updateProductHandler);
router.delete('/:id', deleteProductHandler);
router.delete('/:id/restore', restoreProductHandler);

export default router;
