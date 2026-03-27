"use strict";

const { EventEmitter } = require("node:events");
const { MIClient } = require("./gdb/miClient");
const { createDefaultRegistry } = require("./decoders/decoderRegistry");
const { VariableStore } = require("./model/variableStore");

class MlirDebugSession extends EventEmitter {
  constructor(options = {}) {
    super();
    this.registry = options.registry || createDefaultRegistry();
    this.store = options.store || new VariableStore();
    this.miClient = options.miClient || null;
    this._customEvaluator = options.evaluator || null;
    this.config = {
      maxChildren: options.maxChildren || 200,
      evalTimeoutMs: options.evalTimeoutMs || 80
    };
    this._localsRefByFrame = new Map();
    this._frameByLocalsRef = new Map();
    this._localsLoadedFrames = new Set();
    this._activeFrameId = 1;
  }

  async handleRequest(command, args = {}) {
    switch (command) {
      case "initialize":
        return {
          supportsConfigurationDoneRequest: true,
          supportsStepBack: false
        };
      case "launch":
        await this._handleLaunch(args);
        this.sendEvent("initialized", {});
        return {};
      case "attach":
        await this._handleLaunch(args);
        this.sendEvent("initialized", {});
        return {};
      case "threads":
        return { threads: [{ id: 1, name: "main" }] };
      case "stackTrace":
        return this._stackTraceBody(args);
      case "scopes":
        return this._scopesBody(args);
      case "variables":
        return { variables: await this._variablesBody(args) };
      case "continue":
      case "next":
      case "stepIn":
        this._clearRuntimeCaches();
        this.sendEvent("continued", { threadId: 1, allThreadsContinued: true });
        return { allThreadsContinued: true };
      case "disconnect":
        this._clearRuntimeCaches();
        if (this.miClient) {
          this.miClient.dispose();
        }
        return {};
      default:
        return {};
    }
  }

  async decodeFrameVariables(frameId, locals) {
    const variables = [];
    for (const local of locals) {
      const decoded = await this.registry.decode(local, {
        maxChildren: this.config.maxChildren,
        evaluate: (expr) => this._evaluate(expr)
      });
      variables.push(this._nodeToDapVariable(decoded, frameId));
    }
    return { variables };
  }

  getVariables(reference) {
    const nodes = this.store.getChildren(reference);
    return nodes.map((node) => this._nodeToDapVariable(node, undefined));
  }

  sendEvent(event, body) {
    this.emit("event", { event, body });
  }

  async _handleLaunch(args) {
    if (this.miClient) {
      return;
    }
    const gdbPath = args.gdbPath || "gdb";
    const program = args.program;
    if (!program) {
      return;
    }
    this.miClient = new MIClient();
    this.miClient.start({ gdbPath });
    await this.miClient.enqueue(`-file-exec-and-symbols "${escapeQuotes(program)}"`, 4000);
    if (Array.isArray(args.args) && args.args.length > 0) {
      await this.miClient.enqueue(`-exec-arguments ${args.args.map(quoteArg).join(" ")}`);
    }
  }

  _stackTraceBody(args) {
    const frameId = args.startFrame || 0;
    this._activeFrameId = frameId + 1;
    return {
      stackFrames: [
        {
          id: this._activeFrameId,
          name: "frame",
          line: 1,
          column: 1,
          source: { name: "unknown", path: "" }
        }
      ],
      totalFrames: 1
    };
  }

  async _variablesBody(args) {
    const ref = args.variablesReference || 0;
    if (ref === 0) {
      return [];
    }
    const frameId = this._frameByLocalsRef.get(ref);
    if (frameId && !this._localsLoadedFrames.has(frameId)) {
      await this._loadFrameLocals(frameId, ref);
      this._localsLoadedFrames.add(frameId);
    }
    return this.getVariables(ref);
  }

  _scopesBody(args) {
    const frameId = args.frameId || this._activeFrameId;
    const currentRef = this._localsRefByFrame.get(frameId) || 0;
    if (currentRef) {
      return {
        scopes: [{ name: "Locals", variablesReference: currentRef, expensive: false }]
      };
    }
    return {
      scopes: [
        {
          name: "Locals",
          variablesReference: this._registerLocalsRoot(frameId),
          expensive: false
        }
      ]
    };
  }

  _registerLocalsRoot(frameId) {
    const locals = [];
    const ref = this.store.registerChildren(locals, { frameId, allowEmpty: true });
    this._localsRefByFrame.set(frameId, ref);
    this._frameByLocalsRef.set(ref, frameId);
    return ref;
  }

  _nodeToDapVariable(node, frameId) {
    const childRef = this.store.registerChildren(node.children || [], {
      frameId: Number.isInteger(frameId) ? frameId : undefined
    });
    return {
      name: node.name,
      value: node.value,
      type: node.type,
      variablesReference: childRef
    };
  }

  async _evaluate(expr) {
    if (this._customEvaluator) {
      return withTimeout(this._customEvaluator(expr), this.config.evalTimeoutMs);
    }
    if (!this.miClient) {
      return "";
    }
    const response = await withTimeout(
      this.miClient.enqueue(`-data-evaluate-expression "${escapeQuotes(expr)}"`),
      this.config.evalTimeoutMs
    );
    return response?.results?.value || "";
  }

  _clearRuntimeCaches() {
    this.store.clearAll();
    this._localsRefByFrame.clear();
    this._frameByLocalsRef.clear();
    this._localsLoadedFrames.clear();
  }

  async _loadFrameLocals(frameId, localsRef) {
    const locals = await this._fetchLocals(frameId);
    const decoded = await this.decodeFrameVariables(frameId, locals);
    const nodes = decoded.variables.map((v) => {
      const childRef = v.variablesReference;
      const childNodes = childRef ? this.store.getChildren(childRef) : [];
      return {
        name: v.name,
        value: v.value,
        type: v.type,
        children: childNodes
      };
    });
    this.store.setChildren(localsRef, nodes);
  }

  async _fetchLocals(_frameId) {
    if (!this.miClient || typeof this.miClient.enqueue !== "function") {
      return [];
    }
    const response = await this.miClient.enqueue("-stack-list-variables --simple-values", 500);
    const raw = response?.results?.variables;
    if (!Array.isArray(raw)) {
      return [];
    }
    return raw.map((item) => ({
      name: String(item.name || ""),
      type: String(item.type || ""),
      value: String(item.value || ""),
      expression: String(item.name || "")
    }));
  }
}

function withTimeout(promise, timeoutMs) {
  return Promise.race([
    Promise.resolve(promise),
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error("evaluation timed out")), timeoutMs);
    })
  ]);
}

function quoteArg(arg) {
  return `"${escapeQuotes(String(arg))}"`;
}

function escapeQuotes(text) {
  return String(text).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

module.exports = {
  MlirDebugSession
};
