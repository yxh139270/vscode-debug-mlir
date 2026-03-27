const test = require("node:test");
const assert = require("node:assert/strict");

const { VariableStore } = require("../adapter/model/variableStore");

test("VariableStore allocates and resolves references", () => {
  const store = new VariableStore();
  const ref = store.registerChildren([{ name: "x", value: "1", children: [] }]);
  assert.ok(ref > 0);
  assert.equal(store.getChildren(ref).length, 1);
  assert.equal(store.getChildren(ref)[0].name, "x");
});

test("VariableStore clears frame-scoped nodes", () => {
  const store = new VariableStore();
  const ref = store.registerChildren([{ name: "x", value: "1", children: [] }], { frameId: 7 });
  assert.equal(store.getChildren(ref).length, 1);
  store.clearFrame(7);
  assert.equal(store.getChildren(ref).length, 0);
});
