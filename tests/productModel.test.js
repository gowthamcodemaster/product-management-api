import { test, describe, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { ProductStore } from '../src/models/ProductStore.js';

describe('ProductStore - Indexed Lookups', () => {
  let store;

  beforeEach(() => {
    store = new ProductStore();
  });

  describe('Category Index', () => {
    test('should maintain category index on create', () => {
      store.create({ name: 'Product 1', sku: 'SKU1', category: 'electronics', price: 100, stock: 10 });
      store.create({ name: 'Product 2', sku: 'SKU2', category: 'electronics', price: 200, stock: 5 });
      store.create({ name: 'Product 3', sku: 'SKU3', category: 'clothing', price: 50, stock: 20 });

      const electronics = store.findAll({ category: 'electronics' });
      assert.strictEqual(electronics.length, 2);
      assert.ok(electronics.every(p => p.category === 'electronics'));

      const clothing = store.findAll({ category: 'clothing' });
      assert.strictEqual(clothing.length, 1);
      assert.strictEqual(clothing[0].category, 'clothing');
    });

    test('should return empty array for non-existent category', () => {
      store.create({ name: 'Product 1', sku: 'SKU1', category: 'electronics', price: 100, stock: 10 });

      const result = store.findAll({ category: 'nonexistent' });
      assert.strictEqual(result.length, 0);
    });

    test('should update category index when product category changes', () => {
      const product = store.create({ name: 'Product 1', sku: 'SKU1', category: 'electronics', price: 100, stock: 10 });

      const electronicsBefore = store.findAll({ category: 'electronics' });
      assert.strictEqual(electronicsBefore.length, 1);

      store.update(product.id, { category: 'clothing' });

      const electronicsAfter = store.findAll({ category: 'electronics' });
      assert.strictEqual(electronicsAfter.length, 0);

      const clothingAfter = store.findAll({ category: 'clothing' });
      assert.strictEqual(clothingAfter.length, 1);
      assert.strictEqual(clothingAfter[0].id, product.id);
    });
  });

  describe('Status Index', () => {
    test('should maintain status index on create', () => {
      store.create({ name: 'Product 1', sku: 'SKU1', status: 'active', price: 100, stock: 10 });
      store.create({ name: 'Product 2', sku: 'SKU2', status: 'active', price: 200, stock: 5 });
      store.create({ name: 'Product 3', sku: 'SKU3', status: 'inactive', price: 50, stock: 20 });

      const active = store.findAll({ status: 'active' });
      assert.strictEqual(active.length, 2);
      assert.ok(active.every(p => p.status === 'active'));

      const inactive = store.findAll({ status: 'inactive' });
      assert.strictEqual(inactive.length, 1);
      assert.strictEqual(inactive[0].status, 'inactive');
    });

    test('should return empty array for non-existent status', () => {
      store.create({ name: 'Product 1', sku: 'SKU1', status: 'active', price: 100, stock: 10 });

      const result = store.findAll({ status: 'nonexistent' });
      assert.strictEqual(result.length, 0);
    });

    test('should update status index when product status changes', () => {
      const product = store.create({ name: 'Product 1', sku: 'SKU1', status: 'active', price: 100, stock: 10 });

      const activeBefore = store.findAll({ status: 'active' });
      assert.strictEqual(activeBefore.length, 1);

      store.update(product.id, { status: 'discontinued' });

      const activeAfter = store.findAll({ status: 'active' });
      assert.strictEqual(activeAfter.length, 0);

      const discontinuedAfter = store.findAll({ status: 'discontinued' });
      assert.strictEqual(discontinuedAfter.length, 1);
      assert.strictEqual(discontinuedAfter[0].id, product.id);
    });
  });

  describe('Combined Category and Status Index', () => {
    test('should use both indexes for combined filter', () => {
      store.create({ name: 'P1', sku: 'SKU1', category: 'electronics', status: 'active', price: 100, stock: 10 });
      store.create({ name: 'P2', sku: 'SKU2', category: 'electronics', status: 'inactive', price: 200, stock: 5 });
      store.create({ name: 'P3', sku: 'SKU3', category: 'clothing', status: 'active', price: 50, stock: 20 });
      store.create({ name: 'P4', sku: 'SKU4', category: 'clothing', status: 'inactive', price: 75, stock: 15 });

      const electronicsActive = store.findAll({ category: 'electronics', status: 'active' });
      assert.strictEqual(electronicsActive.length, 1);
      assert.strictEqual(electronicsActive[0].category, 'electronics');
      assert.strictEqual(electronicsActive[0].status, 'active');

      const clothingInactive = store.findAll({ category: 'clothing', status: 'inactive' });
      assert.strictEqual(clothingInactive.length, 1);
      assert.strictEqual(clothingInactive[0].category, 'clothing');
      assert.strictEqual(clothingInactive[0].status, 'inactive');
    });

    test('should return empty for non-matching combination', () => {
      store.create({ name: 'P1', sku: 'SKU1', category: 'electronics', status: 'active', price: 100, stock: 10 });

      const result = store.findAll({ category: 'electronics', status: 'inactive' });
      assert.strictEqual(result.length, 0);
    });
  });

  describe('Index Maintenance on Delete/Restore', () => {
    test('should remove from indexes on delete (soft delete)', () => {
      const product = store.create({ name: 'Product 1', sku: 'SKU1', category: 'electronics', status: 'active', price: 100, stock: 10 });

      const beforeDelete = store.findAll({ category: 'electronics' });
      assert.strictEqual(beforeDelete.length, 1);

      store.delete(product.id);

      const afterDelete = store.findAll({ category: 'electronics' });
      assert.strictEqual(afterDelete.length, 0);

      const afterDeleteStatus = store.findAll({ status: 'active' });
      assert.strictEqual(afterDeleteStatus.length, 0);
    });

    test('should add back to indexes on restore', () => {
      const product = store.create({ name: 'Product 1', sku: 'SKU1', category: 'electronics', status: 'active', price: 100, stock: 10 });
      store.delete(product.id);

      const afterDelete = store.findAll({ category: 'electronics' });
      assert.strictEqual(afterDelete.length, 0);

      store.restore(product.id);

      const afterRestore = store.findAll({ category: 'electronics' });
      assert.strictEqual(afterRestore.length, 1);
      assert.strictEqual(afterRestore[0].id, product.id);

      const afterRestoreStatus = store.findAll({ status: 'active' });
      assert.strictEqual(afterRestoreStatus.length, 1);
    });
  });

  describe('Index Maintenance on Bulk Create', () => {
    test('should maintain indexes for bulk created products', () => {
      store.createBulk([
        { name: 'P1', sku: 'SKU1', category: 'electronics', status: 'active', price: 100, stock: 10 },
        { name: 'P2', sku: 'SKU2', category: 'electronics', status: 'inactive', price: 200, stock: 5 },
        { name: 'P3', sku: 'SKU3', category: 'clothing', status: 'active', price: 50, stock: 20 }
      ]);

      const electronics = store.findAll({ category: 'electronics' });
      assert.strictEqual(electronics.length, 2);

      const active = store.findAll({ status: 'active' });
      assert.strictEqual(active.length, 2);

      const electronicsActive = store.findAll({ category: 'electronics', status: 'active' });
      assert.strictEqual(electronicsActive.length, 1);
    });
  });

  describe('Index Maintenance on Clear', () => {
    test('should clear all indexes on clear()', () => {
      store.create({ name: 'P1', sku: 'SKU1', category: 'electronics', status: 'active', price: 100, stock: 10 });
      store.create({ name: 'P2', sku: 'SKU2', category: 'clothing', status: 'inactive', price: 50, stock: 20 });

      store.clear();

      const all = store.findAll({});
      assert.strictEqual(all.length, 0);

      const electronics = store.findAll({ category: 'electronics' });
      assert.strictEqual(electronics.length, 0);

      const active = store.findAll({ status: 'active' });
      assert.strictEqual(active.length, 0);
    });
  });

  describe('Other Filters Still Work', () => {
    beforeEach(() => {
      store.create({ name: 'Laptop', sku: 'SKU1', category: 'electronics', status: 'active', price: 1000, stock: 5 });
      store.create({ name: 'T-Shirt', sku: 'SKU2', category: 'clothing', status: 'active', price: 25, stock: 50 });
      store.create({ name: 'Book', sku: 'SKU3', category: 'books', status: 'inactive', price: 15, stock: 0 });
    });

    test('minPrice filter works with indexed lookups', () => {
      const result = store.findAll({ category: 'electronics', minPrice: 500 });
      assert.strictEqual(result.length, 1);
      assert.strictEqual(result[0].name, 'Laptop');
    });

    test('maxPrice filter works with indexed lookups', () => {
      const result = store.findAll({ category: 'clothing', maxPrice: 30 });
      assert.strictEqual(result.length, 1);
      assert.strictEqual(result[0].name, 'T-Shirt');
    });

    test('search filter works with indexed lookups', () => {
      const result = store.findAll({ category: 'electronics', search: 'lap' });
      assert.strictEqual(result.length, 1);
      assert.strictEqual(result[0].name, 'Laptop');
    });

    test('inStock filter works with indexed lookups', () => {
      const result = store.findAll({ status: 'active', inStock: true });
      assert.strictEqual(result.length, 2);

      const outOfStock = store.findAll({ status: 'inactive', inStock: false });
      assert.strictEqual(outOfStock.length, 1);
      assert.strictEqual(outOfStock[0].name, 'Book');
    });

    test('no filters returns all non-archived products', () => {
      const result = store.findAll({});
      assert.strictEqual(result.length, 3);
    });
  });
});