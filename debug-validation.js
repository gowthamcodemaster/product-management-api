import { createApp } from './src/app.js';
import request from 'supertest';

const app = createApp();
const products = [
  { name: 'Product 1', sku: 'GOOD-001', category: 'electronics', price: 99.99, stock: 10 },
  { name: '', sku: 'BAD-001', category: 'electronics', price: 99.99, stock: 10 },
];

const response = await request(app).post('/products/bulk').send({ products });
console.log('Status:', response.status);
console.log('Body:', JSON.stringify(response.body, null, 2));