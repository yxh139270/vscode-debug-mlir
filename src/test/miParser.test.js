const test = require("node:test");
const assert = require("node:assert/strict");

const { parseMiLine } = require("../adapter/gdb/miParser");

test("parseMiLine parses result record", () => {
  const rec = parseMiLine('12^done,bkpt={number="1"}');
  assert.equal(rec.kind, "result");
  assert.equal(rec.token, 12);
  assert.equal(rec.class, "done");
  assert.equal(rec.results.bkpt.number, "1");
});

test("parseMiLine parses async record", () => {
  const rec = parseMiLine('*stopped,reason="breakpoint-hit",thread-id="1"');
  assert.equal(rec.kind, "async");
  assert.equal(rec.asyncClass, "stopped");
  assert.equal(rec.results.reason, "breakpoint-hit");
  assert.equal(rec.results["thread-id"], "1");
});
