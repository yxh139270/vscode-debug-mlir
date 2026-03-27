const test = require("node:test");
const assert = require("node:assert/strict");

const { MIClient } = require("../adapter/gdb/miClient");

class FakeTransport {
  constructor() {
    this.lines = [];
    this.callbacks = [];
    this.closed = false;
  }

  write(line) {
    this.lines.push(line);
  }

  onLine(cb) {
    this.callbacks.push(cb);
  }

  emit(line) {
    for (const cb of this.callbacks) {
      cb(line);
    }
  }

  dispose() {
    this.closed = true;
  }
}

test("MIClient serializes command queue and resolves in order", async () => {
  const transport = new FakeTransport();
  const client = new MIClient({ transport, defaultTimeoutMs: 200 });

  const p1 = client.enqueue("-break-insert main");
  const p2 = client.enqueue("-exec-run");
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(transport.lines.length, 1);
  const token1 = Number(transport.lines[0].match(/^(\d+)/)[1]);

  transport.emit(`${token1}^done,bkpt={number="1"}`);
  const r1 = await p1;
  assert.equal(r1.class, "done");

  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(transport.lines.length, 2);
  const token2 = Number(transport.lines[1].match(/^(\d+)/)[1]);
  transport.emit(`${token2}^running`);
  const r2 = await p2;
  assert.equal(r2.class, "running");
});

test("MIClient rejects timed out command", async () => {
  const transport = new FakeTransport();
  const client = new MIClient({ transport, defaultTimeoutMs: 20 });
  const p = client.enqueue("-thread-info");
  await assert.rejects(p, /timed out/i);
});
