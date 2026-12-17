# Product Management API

REST API for an internal product catalogue with search, filtering, and soft-archive support.

## Quick Start

```bash
# Install dependencies
npm install

# Start server (port 3000)
npm start

# Development with auto-reload
npm dev

# Run tests
npm test
```

## API Endpoints

Base URL: `http://localhost:3000/products`

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | List products (with optional filters) |
| GET | `/:id` | Get a product by ID |
| POST | `/` | Create a new product |
| POST | `/bulk` | Create multiple products |
| PATCH | `/:id` | Partially update a product |
| DELETE | `/:id` | Soft-delete (archive) a product |
| DELETE | `/:id/restore` | Restore an archived product |

### Query Parameters (GET `/`)

| Parameter | Type | Description |
|-----------|------|-------------|
| `category` | string | Filter by category: `electronics`, `clothing`, `food`, `books`, `other` |
| `status` | string | Filter by status: `active`, `inactive`, `discontinued` |
| `minPrice` | number | Minimum price (exclusive) |
| `maxPrice` | number | Maximum price (inclusive) |
| `search` | string | Search term matched against name, SKU, and description |
| `inStock` | string | Filter by stock: `true` or `false` |

### Product Schema

```json
{
  "id": "uuid",
  "name": "string (1-150 chars)",
  "sku": "string (3-20 chars, uppercase alphanumeric with hyphens)",
  "description": "string",
  "category": "electronics | clothing | food | books | other",
  "price": "number (> 0, max 2 decimals)",
  "stock": "integer (>= 0)",
  "status": "active | inactive | discontinued",
  "createdAt": "ISO 8601 datetime",
  "archivedAt": "ISO 8601 datetime or null"
}
```

### Response Envelope

**Success:**
```json
{ "success": true, "data": <payload> }
```

**Error:**
```json
{ "success": false, "error": { "message": "...", "code": "VALIDATION_ERROR|NOT_FOUND|CONFLICT", "details": [...] } }
```

## Project Structure

```
src/
├── index.js           # Express entry point (listen only)
├── app.js             # Express factory (exported, no listen)
├── models/            # In-memory data store
├── controllers/       # Request handlers
├── routes/            # Express routers
├── middleware/        # catchAsync, errorHandler
└── validators/        # express-validator chains
```

## Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| express | ^4.19.2 | Web framework |
| express-validator | ^6.14.0 | Request validation |
| uuid | ^14.0.3 | UUID v4 generation |
| zod | ^4.6.7 | Schema validation |
| @modelcontextprotocol/sdk | ^1.32.2 | MCP server support |

## Testing

- Framework: Node.js built-in `node:test` + `supertest`
- Coverage target: > 85% for `src/` files
- Run: `npm test`
- Coverage: `npm run test:coverage`

## Linting OpenAPI Spec

```bash
npx @redocly/cli lint docs/openapi.yaml
```