# Research Notes: Current Code Patterns

## Model Method Structure (src/models/ProductStore.js)

**Class-based store with Map-based indexes**
- `ProductStore` class with constructor initializing `_products`, `_skuIndex`, `_categoryIndex`, `_statusIndex` Maps
- Private helper methods prefixed with `_` (e.g., `_addToIndexes`, `_addToCategoryIndex`, `_removeFromIndexes`)
- Public CRUD methods: `create`, `findAll`, `findById`, `findBySku`, `update`, `delete`, `restore`, `createBulk`
- Validation integrated into model methods (throws Errors with `statusCode` and `details` properties)
- `toPublicProduct` helper strips `archivedAt` from returned objects
- `validateProduct` function (outside class) used by both `create` and `update` with `isUpdate` flag
- `applyPatch` function merges partial updates while preserving immutable fields (id, createdAt, archivedAt)
- `parseFilters` exported function for query parameter parsing

**New method pattern (createBulk):**
- Accepts array of product data
- Structural validation first (array check, length limits)
- Collects all validation errors before throwing (atomic validation)
- Checks for duplicate SKUs within batch using Set
- Checks for SKU conflicts with existing store
- Only creates products after ALL validation passes
- Returns array of created public products

## Validator Export/Import Patterns (src/validators/productValidator.js)

**Named exports for each validator chain:**
- `validateCreate` - array of express-validator chains for POST /products
- `validateUpdate` - array for PATCH /products/:id
- `validateFilters` - array for GET /products query params
- `validateBulkCreate` - array for POST /products/bulk body validation
- `handleValidationErrors` - middleware to process validationResult
- `handleBulkValidationErrors` - re-export of same handler (identical logic)

**Validator composition:**
- Reusable field validators as constants (nameValidator, skuValidator, etc.)
- Required vs optional variants (requiredPriceValidator vs priceValidator)
- Custom validators using `.custom()` for complex rules (decimal places, batch size)
- Structural error prefix (`[STRUCTURAL]`) to distinguish 400 vs 422 errors
- `createValidationErrorResponse` helper determines status code and error code

**Import pattern in routes:**
```js
import {
  validateCreate,
  validateUpdate,
  validateFilters,
  validateBulkCreate,
  handleValidationErrors,
  handleBulkValidationErrors
} from '../validators/productValidator.js';
```

## Controller-Model Interaction (src/controllers/productController.js)

**Store instance:**
- Single exported `store = new ProductStore()` instance
- Controllers import this shared instance: `import { store } from '../models/ProductStore.js'`

**Handler pattern:**
- All handlers wrapped with `catchAsync` from middleware
- Destructure only allowed fields from `req.body` using `CREATE_FIELDS`/`UPDATE_FIELDS` arrays
- Call model method directly: `store.create(input)`, `store.createBulk(products)`
- Use `createResponse(success, data, error)` helper for consistent envelope
- Return 201 for creations, 200 for reads/updates, 204 for deletes (not used here - returns 200 with message)
- 404 handling: check model return value (null/false) and return error envelope
- 409/422 handled by model throwing errors with statusCode (caught by errorHandler middleware)

**Bulk handler:**
```js
const createBulkHandler = catchAsync(async (req, res) => {
  const { products } = req.body;
  const createdProducts = store.createBulk(products);
  res.status(201).json(createResponse(true, { created: createdProducts.length, products: createdProducts }));
});
```

## Route-Controller-Validator Wiring (src/routes/products.js)

**Import pattern:**
```js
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
```

**Route definition order:**
1. Validators first (array of chains)
2. Error handler middleware
3. Controller handler

```js
router.get('/', validateFilters, handleValidationErrors, getProducts);
router.get('/:id', getProductById);
router.post('/', validateCreate, handleValidationErrors, createProductHandler);
router.post('/bulk', validateBulkCreate, handleBulkValidationErrors, createBulkHandler);
router.patch('/:id', validateUpdate, handleValidationErrors, updateProductHandler);
router.delete('/:id', deleteProductHandler);
router.delete('/:id/restore', restoreProductHandler);
```

**Key patterns:**
- Validators are separate from routes (never inline)
- Same error handler reused for bulk (`handleBulkValidationErrors = handleValidationErrors`)
- No validators on DELETE endpoints (only ID param validation which is handled by Express)
- Router exported as default