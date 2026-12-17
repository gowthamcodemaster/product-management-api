# OpenAPI Spec vs Implementation Discrepancies

> Auto-generated from openapi-sync agent review on 2026-12-17

## Summary
**Status: OUT OF SYNC** — 7 issues found (1 High, 4 Medium, 2 Low)

---

## Issues

### HIGH: Missing `/products/bulk` endpoint in spec
- **Location**: `docs/openapi.yaml`
- **Details**: `POST /products/bulk` exists in:
  - `src/routes/products.js:24` (route definition)
  - `src/controllers/productController.js` (`createBulkHandler`)
  - `src/validators/productValidator.js` (`validateBulkCreate`)
- **Action**: Add endpoint to OpenAPI spec

### MEDIUM: maxPrice validation mismatch
- **Spec**: `minimum: 0` (inclusive, `>= 0`)
- **Impl**: `isFloat({ gt: 0 })` (exclusive, `> 0`)
- **Location**: `src/validators/productValidator.js:78-83`
- **Action**: Align spec and implementation

### MEDIUM: Validation error HTTP status code
- **Spec**: Documents `422 Unprocessable Entity` for POST/PATCH validation failures
- **Impl**: Returns `400 Bad Request` (both `handleValidationErrors` and `store.validateProduct` throw 400)
- **Location**: `src/validators/productValidator.js:152-167`, `src/models/ProductStore.js`
- **Action**: Decide on 400 vs 422 and align both

### MEDIUM: ErrorResponse code enum incomplete
- **Spec enum**: `[VALIDATION_ERROR, NOT_FOUND, CONFLICT]`
- **Impl also returns**: `INVALID_JSON`, `INTERNAL_ERROR`, `ERROR`
- **Location**: `src/middleware/errorHandler.js:12-16, 19-25, 27-42`
- **Action**: Add missing codes to spec enum

### MEDIUM: Undocumented 500 responses
- **Spec**: No `500` response documented on any endpoint
- **Impl**: Error handler returns `500 Internal server error` with `INTERNAL_ERROR` code
- **Location**: `src/middleware/errorHandler.js:27-42`
- **Action**: Add `500` response to all endpoints in spec

### LOW: description field not validated
- **Spec**: `description` in `ProductBase` schema (optional string)
- **Impl**: Missing from `validateCreate` and `validateUpdate` validator chains (though accepted by controller)
- **Location**: `src/validators/productValidator.js:47-69`
- **Action**: Add `description` to validator chains or remove from spec

### LOW: ErrorResponse details field not always present
- **Spec**: `details` array only when code is `VALIDATION_ERROR`
- **Impl**: Error handler includes `details` when `err.details` exists (for any error type)
- **Location**: `src/middleware/errorHandler.js:40`
- **Action**: Clarify spec or restrict impl

---

## Endpoint Coverage Matrix

| Endpoint | In Spec | In Routes | Status |
|----------|---------|-----------|--------|
| GET /products | ✓ | ✓ | Match |
| POST /products | ✓ | ✓ | Match |
| GET /products/{id} | ✓ | ✓ | Match |
| PATCH /products/{id} | ✓ | ✓ | Match |
| DELETE /products/{id} | ✓ | ✓ | Match |
| DELETE /products/{id}/restore | ✓ | ✓ | Match |
| POST /products/bulk | ✗ | ✓ | **Missing from spec** |

---

## Field/Enum Consistency

| Field/Enum | Spec | Constants | Validator | Status |
|------------|------|-----------|-----------|--------|
| Category | `electronics, clothing, food, books, other` | ✓ | ✓ | Match |
| Status | `active, inactive, discontinued` | ✓ | ✓ | Match |
| SKU pattern | `^[A-Z0-9-]{3,20}$` | — | ✓ | Match |
| Price | `>0, max 2 decimals` | — | ✓ | Match |
| Stock | `integer >= 0` | — | ✓ | Match |

---

## Response Envelope Format

| Type | Spec | Impl | Status |
|------|------|------|--------|
| Success | `{ success: true, data: <payload> }` | ✓ | Match |
| Error | `{ success: false, data: null, error: { message, code, details? } }` | ✓ | Match (for documented codes) |

---

## Recommended Fix Order

1. **Add `POST /products/bulk` to `docs/openapi.yaml`** (High - missing endpoint)
2. **Align maxPrice validation** (Medium - spec/impl mismatch)
3. **Decide on validation status code (400 vs 422)** (Medium - affects all mutating endpoints)
4. **Add missing error codes to spec enum** (Medium - INVALID_JSON, INTERNAL_ERROR, ERROR)
5. **Add 500 responses to all endpoints** (Medium - error handling completeness)
6. **Add description to validators** (Low - field validation completeness)
7. **Clarify details field behavior** (Low - spec/impl consistency)

---

## Files to Modify

- `docs/openapi.yaml` — Primary spec updates
- `src/validators/productValidator.js` — Add `description` validator; consider maxPrice alignment
- `src/middleware/errorHandler.js` — Consider status code alignment (400 vs 422)