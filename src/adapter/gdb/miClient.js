"use strict";

const { spawn } = require("node:child_process");
const readline = require("node:readline");
const { parseMiLine } = require("./miParser");

class MIClient {
  constructor(options = {}) {
    this.defaultTimeoutMs = options.defaultTimeoutMs || 1000;
    this.transport = options.transport || null;
    this._token = 1;
    this._pending = new Map();
    this._queue = Promise.resolve();
    this._asyncListeners = new Set();
    if (this.transport) {
      this._bindTransport(this.transport);
    }
  }

  start({ gdbPath = "gdb", args = [] } = {}) {
    if (this.transport) {
      return;
    }
    const cp = spawn(gdbPath, ["--interpreter=mi2", ...args], {
      stdio: ["pipe", "pipe", "pipe"]
    });
    this.transport = createStreamTransport(cp);
    this._bindTransport(this.transport);
  }

  onAsync(listener) {
    this._asyncListeners.add(listener);
    return () => this._asyncListeners.delete(listener);
  }

  enqueue(command, timeoutMs = this.defaultTimeoutMs) {
    const run = () => this._sendCommand(command, timeoutMs);
    const promise = this._queue.then(run, run);
    this._queue = promise.catch(() => {});
    return promise;
  }

  dispose() {
    for (const [token, pending] of this._pending.entries()) {
      clearTimeout(pending.timer);
      pending.reject(new Error(`MI command ${token} canceled: client disposed`));
    }
    this._pending.clear();
    if (this.transport && typeof this.transport.dispose === "function") {
      this.transport.dispose();
    }
  }

  _bindTransport(transport) {
    if (!transport || typeof transport.onLine !== "function" || typeof transport.write !== "function") {
      throw new Error("invalid MI transport");
    }
    transport.onLine((line) => this._handleLine(line));
  }

  _sendCommand(command, timeoutMs) {
    if (!this.transport) {
      throw new Error("MI client transport not started");
    }
    const token = this._token++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this._pending.delete(token);
        reject(new Error(`MI command timed out: ${command}`));
      }, timeoutMs);
      this._pending.set(token, { resolve, reject, timer, command });
      this.transport.write(`${token}${command}\n`);
    });
  }

  _handleLine(line) {
    let record;
    try {
      record = parseMiLine(line);
    } catch {
      return;
    }

    if (record.kind === "result" && record.token != null) {
      const pending = this._pending.get(record.token);
      if (!pending) {
        return;
      }
      clearTimeout(pending.timer);
      this._pending.delete(record.token);
      pending.resolve(record);
      return;
    }

    if (record.kind === "async") {
      for (const listener of this._asyncListeners) {
        try {
          listener(record);
        } catch {
          // keep dispatching other listeners
        }
      }
    }
  }
}

function createStreamTransport(childProcess) {
  let lineCallback = () => {};
  const outRl = readline.createInterface({ input: childProcess.stdout });
  const errRl = readline.createInterface({ input: childProcess.stderr });

  outRl.on("line", (line) => lineCallback(line));
  errRl.on("line", (line) => lineCallback(`&"${line.replace(/"/g, '\\"')}"`));

  return {
    write(line) {
      childProcess.stdin.write(line);
    },
    onLine(cb) {
      lineCallback = cb;
    },
    dispose() {
      outRl.close();
      errRl.close();
      childProcess.kill();
    }
  };
}

module.exports = {
  MIClient
};
