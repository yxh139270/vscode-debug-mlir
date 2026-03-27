const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("package contributes mlir-cppdbg debugger", () => {
  const pkgPath = path.join(__dirname, "../../package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  assert.equal(pkg.contributes.debuggers[0].type, "mlir-cppdbg");
});

test("README documents mlir-cppdbg usage", () => {
  const readmePath = path.join(__dirname, "../../README.md");
  const readme = fs.readFileSync(readmePath, "utf8");
  assert.match(readme, /mlir-cppdbg/);
});
