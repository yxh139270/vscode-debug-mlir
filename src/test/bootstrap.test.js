const test = require('node:test');
const assert = require('node:assert/strict');

const { EXTENSION_ID } = require('../extension');

test('exports extension id', () => {
  assert.equal(EXTENSION_ID, 'xuehua.mlir-debug');
});
