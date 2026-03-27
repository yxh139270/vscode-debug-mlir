const test = require("node:test");
const assert = require("node:assert/strict");

const { MlirDebugSession } = require("../adapter/mlirDebugSession");

test("MlirDebugSession maps decoded variables into expandable tree", async () => {
  const values = {
    "op->name": "toy.constant",
    "op->results_count": "1",
    "op->operands_count": "0",
    "op->attrs_summary": "{value=42}",
    "op->location": "loc(\"toy.mlir\":1:1)"
  };

  const session = new MlirDebugSession({
    evaluator: async (expr) => values[expr] || ""
  });

  const result = await session.decodeFrameVariables(3, [
    { name: "op", type: "mlir::Operation *", expression: "op", value: "0x1234" }
  ]);

  assert.equal(result.variables.length, 1);
  assert.equal(result.variables[0].name, "op");
  assert.match(result.variables[0].value, /^Operation\(name="/);
  assert.ok(result.variables[0].variablesReference > 0);

  const children = session.getVariables(result.variables[0].variablesReference);
  assert.deepEqual(
    children.map((c) => c.name),
    ["name", "results", "operands", "attributes", "location"]
  );
});

test("MlirDebugSession fetches locals via MI and decodes on variables request", async () => {
  const values = {
    "vec.size()": "2",
    "vec.capacity()": "4",
    "vec[0]": "11",
    "vec[1]": "12"
  };
  const fakeMiClient = {
    async enqueue(command) {
      if (command.startsWith("-stack-list-variables")) {
        return {
          class: "done",
          results: {
            variables: [{ name: "vec", type: "llvm::SmallVector<int>", value: "{...}" }]
          }
        };
      }
      if (command.startsWith("-data-evaluate-expression")) {
        const m = command.match(/"(.+)"$/);
        const expr = m ? m[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\") : "";
        return {
          class: "done",
          results: { value: values[expr] || "" }
        };
      }
      return { class: "done", results: {} };
    }
  };

  const session = new MlirDebugSession({ miClient: fakeMiClient });
  const scopes = await session.handleRequest("scopes", { frameId: 1 });
  const localsRef = scopes.scopes[0].variablesReference;
  const body = await session.handleRequest("variables", { variablesReference: localsRef });
  assert.equal(body.variables.length, 1);
  assert.equal(body.variables[0].name, "vec");
  assert.equal(body.variables[0].value, "SmallVector<int>(size=2, capacity=4)");
});
