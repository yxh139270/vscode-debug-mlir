const test = require("node:test");
const assert = require("node:assert/strict");

const { createDefaultRegistry } = require("../adapter/decoders/decoderRegistry");

function makeContext(values, options = {}) {
  return {
    maxChildren: options.maxChildren || 200,
    evaluate: async (expr) => {
      if (Object.prototype.hasOwnProperty.call(values, expr)) {
        return values[expr];
      }
      return "";
    }
  };
}

test("registry matches well-known MLIR/LLVM types", () => {
  const registry = createDefaultRegistry();
  assert.equal(registry.match({ type: "llvm::SmallVector<int>" }).id, "small-vector");
  assert.equal(registry.match({ type: "mlir::Operation *" }).id, "operation");
  assert.equal(registry.match({ type: "mlir::Attribute" }).id, "attribute");
});

test("small vector decoder renders indexed children", async () => {
  const registry = createDefaultRegistry();
  const node = await registry.decode(
    { name: "vec", type: "llvm::SmallVector<int>", expression: "vec" },
    makeContext({
      "vec.size()": "3",
      "vec.capacity()": "8",
      "vec[0]": "7",
      "vec[1]": "8",
      "vec[2]": "9"
    })
  );
  assert.equal(node.value, "SmallVector<int>(size=3, capacity=8)");
  assert.equal(node.children.length, 3);
  assert.equal(node.children[1].name, "[1]");
  assert.equal(node.children[1].value, "8");
});

test("operation decoder emits fixed child order", async () => {
  const registry = createDefaultRegistry();
  const node = await registry.decode(
    { name: "op", type: "mlir::Operation *", expression: "op" },
    makeContext({
      "op->name": "toy.add",
      "op->results_count": "1",
      "op->operands_count": "2",
      "op->attrs_summary": "{lhs=1,rhs=2}",
      "op->location": "loc(\"main.mlir\":10:3)"
    })
  );
  assert.equal(node.value, 'Operation(name="toy.add")');
  assert.deepEqual(
    node.children.map((c) => c.name),
    ["name", "results", "operands", "attributes", "location"]
  );
});
