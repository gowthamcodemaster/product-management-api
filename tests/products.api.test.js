import { test, describe, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import request from 'supertest';
import { store } from '../src/controllers/productController.js';

describe('POST /products/bulk', () => {
  let app;

  beforeEach(() => {
    store.clear();
    app = createApp();
  });

  const validProduct = (overrides = {}) => ({
    name: 'Test Product',
    sku: 'TEST-001',
    category: 'electronics',
    price: 99.99,
    stock: 10,
    ...overrides,
  });

  describe('Successful batch creation', () => {
    test('should create multiple products and return 201 with created count and products', async () => {
      const products = [
        validProduct({ name: 'Product 1', sku: 'SKU-001' }),
        validProduct({ name: 'Product 2', sku: 'SKU-002', category: 'clothing', price: 29.99, stock: 50 }),
        validProduct({ name: 'Product 3', sku: 'SKU-003', category: 'books', price: 19.99, stock: 100 }),
      ];

      const response = await request(app)
        .post('/products/bulk')
        .send({ products })
        .expect(201);

      assert.strictEqual(response.body.success, true);
      assert.ok(response.body.data);
      assert.strictEqual(response.body.data.created, 3);
      assert.strictEqual(response.body.data.products.length, 3);

      response.body.data.products.forEach((product, index) => {
        assert.ok(product.id);
        assert.ok(product.createdAt);
        assert.strictEqual(product.name, products[index].name);
        assert.strictEqual(product.sku, products[index].sku);
        assert.strictEqual(product.category, products[index].category);
        assert.strictEqual(product.price, products[index].price);
        assert.strictEqual(product.stock, products[index].stock);
        assert.strictEqual(product.status, 'active');
        // archivedAt is internal and not exposed in public API
        assert.strictEqual(product.archivedAt, undefined);
      });

      const allProducts = store.findAll({});
      assert.strictEqual(allProducts.length, 3);
    });

    test('should create single product in batch', async () => {
      const products = [validProduct({ sku: 'SINGLE-001' })];

      const response = await request(app)
        .post('/products/bulk')
        .send({ products })
        .expect(201);

      assert.strictEqual(response.body.success, true);
      assert.strictEqual(response.body.data.created, 1);
      assert.strictEqual(response.body.data.products.length, 1);
    });

    test('should apply default category and status when not provided', async () => {
      const products = [
        { name: 'Minimal Product', sku: 'MIN-001', price: 10, stock: 5 },
      ];

      const response = await request(app)
        .post('/products/bulk')
        .send({ products })
        .expect(201);

      assert.strictEqual(response.body.data.products[0].category, 'other');
      assert.strictEqual(response.body.data.products[0].status, 'active');
    });

    test('should accept optional description and status fields', async () => {
      const products = [
        validProduct({ sku: 'DESC-001', description: 'A great product', status: 'inactive' }),
      ];

      const response = await request(app)
        .post('/products/bulk')
        .send({ products })
        .expect(201);

      assert.strictEqual(response.body.data.products[0].description, 'A great product');
      assert.strictEqual(response.body.data.products[0].status, 'inactive');
    });
  });

  describe('Validation failures - entire batch rejected', () => {
    test('should reject batch when any product has invalid name', async () => {
      const products = [
        validProduct({ sku: 'GOOD-001' }),
        { ...validProduct({ sku: 'BAD-001' }), name: '' },
      ];

      const response = await request(app)
        .post('/products/bulk')
        .send({ products })
        .expect(422);

      assert.strictEqual(response.body.success, false);
      assert.strictEqual(response.body.error.code, 'VALIDATION_ERROR');
      assert.ok(response.body.error.details);
      assert.ok(response.body.error.details.some(d => d.includes('name is required')));

      const allProducts = store.findAll({});
      assert.strictEqual(allProducts.length, 0);
    });

    test('should reject batch when any product has invalid SKU format', async () => {
      const products = [
        validProduct({ sku: 'GOOD-001' }),
        { ...validProduct({ sku: 'bad-sku' }) },
      ];

      const response = await request(app)
        .post('/products/bulk')
        .send({ products })
        .expect(422);

      assert.strictEqual(response.body.success, false);
      assert.strictEqual(response.body.error.code, 'VALIDATION_ERROR');
      assert.ok(response.body.error.details.some(d => d.includes('sku')));

      const allProducts = store.findAll({});
      assert.strictEqual(allProducts.length, 0);
    });

    test('should reject batch when any product has invalid category', async () => {
      const products = [
        validProduct({ sku: 'GOOD-001' }),
        { ...validProduct({ sku: 'BAD-001' }), category: 'invalid-category' },
      ];

      const response = await request(app)
        .post('/products/bulk')
        .send({ products })
        .expect(422);

      assert.strictEqual(response.body.success, false);
      assert.strictEqual(response.body.error.code, 'VALIDATION_ERROR');
      assert.ok(response.body.error.details.some(d => d.includes('category')));

      const allProducts = store.findAll({});
      assert.strictEqual(allProducts.length, 0);
    });

    test('should reject batch when any product has invalid price', async () => {
      const products = [
        validProduct({ sku: 'GOOD-001' }),
        { ...validProduct({ sku: 'BAD-001' }), price: -5 },
      ];

      const response = await request(app)
        .post('/products/bulk')
        .send({ products })
        .expect(422);

      assert.strictEqual(response.body.success, false);
      assert.strictEqual(response.body.error.code, 'VALIDATION_ERROR');
      assert.ok(response.body.error.details.some(d => d.includes('price is required and must be a positive number')));

      const allProducts = store.findAll({});
      assert.strictEqual(allProducts.length, 0);
    });

    test('should reject batch when any product has invalid stock', async () => {
      const products = [
        validProduct({ sku: 'GOOD-001' }),
        { ...validProduct({ sku: 'BAD-001' }), stock: -1 },
      ];

      const response = await request(app)
        .post('/products/bulk')
        .send({ products })
        .expect(422);

      assert.strictEqual(response.body.success, false);
      assert.strictEqual(response.body.error.code, 'VALIDATION_ERROR');
      assert.ok(response.body.error.details.some(d => d.includes('stock must be a non-negative integer')));

      const allProducts = store.findAll({});
      assert.strictEqual(allProducts.length, 0);
    });

    test('should reject batch when any product has invalid status', async () => {
      const products = [
        validProduct({ sku: 'GOOD-001' }),
        { ...validProduct({ sku: 'BAD-001' }), status: 'unknown' },
      ];

      const response = await request(app)
        .post('/products/bulk')
        .send({ products })
        .expect(422);

      assert.strictEqual(response.body.success, false);
      assert.strictEqual(response.body.error.code, 'VALIDATION_ERROR');
      assert.ok(response.body.error.details.some(d => d.includes('status')));

      const allProducts = store.findAll({});
      assert.strictEqual(allProducts.length, 0);
    });

    test('should reject batch when any product has price with more than 2 decimal places', async () => {
      const products = [
        validProduct({ sku: 'GOOD-001' }),
        { ...validProduct({ sku: 'BAD-001' }), price: 10.123 },
      ];

      const response = await request(app)
        .post('/products/bulk')
        .send({ products })
        .expect(422);

      assert.strictEqual(response.body.success, false);
      assert.strictEqual(response.body.error.code, 'VALIDATION_ERROR');
      assert.ok(response.body.error.details.some(d => d.includes('decimal')));

      const allProducts = store.findAll({});
      assert.strictEqual(allProducts.length, 0);
    });
  });

  describe('Duplicate SKU within batch', () => {
    test('should reject batch with duplicate SKUs in the same request', async () => {
      const products = [
        validProduct({ sku: 'DUP-001' }),
        validProduct({ sku: 'DUP-001' }),
        validProduct({ sku: 'UNIQUE-001' }),
      ];

      const response = await request(app)
        .post('/products/bulk')
        .send({ products })
        .expect(422);

      assert.strictEqual(response.body.success, false);
      assert.strictEqual(response.body.error.code, 'VALIDATION_ERROR');
      assert.ok(response.body.error.details.some(d => d.includes('duplicate SKU in batch')));

      const allProducts = store.findAll({});
      assert.strictEqual(allProducts.length, 0);
    });
  });

  describe('Duplicate SKU already in store', () => {
    test('should reject batch when SKU already exists in store', async () => {
      store.create(validProduct({ sku: 'EXISTING-001' }));

      const products = [
        validProduct({ sku: 'NEW-001' }),
        validProduct({ sku: 'EXISTING-001' }),
      ];

      const response = await request(app)
        .post('/products/bulk')
        .send({ products })
        .expect(422);

      assert.strictEqual(response.body.success, false);
      assert.strictEqual(response.body.error.code, 'VALIDATION_ERROR');
      assert.ok(response.body.error.details.some(d => d.includes('SKU already exists')));

      const allProducts = store.findAll({});
      assert.strictEqual(allProducts.length, 1);
      assert.strictEqual(allProducts[0].sku, 'EXISTING-001');
    });
  });

  describe('Batch exceeding 100 items', () => {
    test('should reject batch with more than 100 products', async () => {
      const products = Array.from({ length: 101 }, (_, i) =>
        validProduct({ sku: `SKU-${String(i + 1).padStart(3, '0')}` })
      );

      const response = await request(app)
        .post('/products/bulk')
        .send({ products })
        .expect(400);

      assert.strictEqual(response.body.success, false);
      assert.strictEqual(response.body.error.code, 'BAD_REQUEST');
      assert.ok(response.body.error.details.some(d => d.includes('batch size exceeds maximum of 100')));

      const allProducts = store.findAll({});
      assert.strictEqual(allProducts.length, 0);
    });

    test('should accept batch with exactly 100 products', async () => {
      const products = Array.from({ length: 100 }, (_, i) =>
        validProduct({ sku: `SKU-${String(i + 1).padStart(3, '0')}`, name: `Product ${i + 1}` })
      );

      const response = await request(app)
        .post('/products/bulk')
        .send({ products })
        .expect(201);

      assert.strictEqual(response.body.success, true);
      assert.strictEqual(response.body.data.created, 100);
      assert.strictEqual(response.body.data.products.length, 100);
    });
  });

  describe('Empty array body', () => {
    test('should reject empty products array', async () => {
      const response = await request(app)
        .post('/products/bulk')
        .send({ products: [] })
        .expect(400);

      assert.strictEqual(response.body.success, false);
      assert.strictEqual(response.body.error.code, 'BAD_REQUEST');
      assert.ok(response.body.error.details.some(d => d.includes('non-empty array')));

      const allProducts = store.findAll({});
      assert.strictEqual(allProducts.length, 0);
    });

    test('should reject missing products field', async () => {
      const response = await request(app)
        .post('/products/bulk')
        .send({})
        .expect(400);

      assert.strictEqual(response.body.success, false);
      assert.strictEqual(response.body.error.code, 'BAD_REQUEST');
      assert.ok(response.body.error.details.some(d => d.includes('products must be a non-empty array')));
    });

    test('should reject non-array products field', async () => {
      const response = await request(app)
        .post('/products/bulk')
        .send({ products: 'not-an-array' })
        .expect(400);

      assert.strictEqual(response.body.success, false);
      assert.strictEqual(response.body.error.code, 'BAD_REQUEST');
      assert.ok(response.body.error.details.some(d => d.includes('products must be a non-empty array')));
    });
  });
});