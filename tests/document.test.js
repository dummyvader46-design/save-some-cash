import test from 'node:test';
import assert from 'node:assert/strict';
import { readDocument } from '../server/document.js';

test('document terms stay separate from shop offers and exclude unrelated fields', async () => {
  const api = {
    extract: async data => ({ job_id: data.file[0].name }),
    getStatus: async id => ({ status: id === 'document.pdf' ? 'completed' : 'failed' }),
    getResults: async () => ({ result: { price: '₹399', gst: '', contact: 'private' } })
  };
  assert.deepEqual((await readDocument(Buffer.from('%PDF-1.4'), api)).values, {price:'₹399'});
  await assert.rejects(readDocument(Buffer.from('invalid'), api), /PDF/);
});
