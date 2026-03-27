"use strict";

class VariableStore {
  constructor() {
    this._nextRef = 1;
    this._childrenByRef = new Map();
    this._refsByFrame = new Map();
  }

  registerChildren(children, options = {}) {
    const list = Array.isArray(children) ? children : [];
    if (list.length === 0 && !options.allowEmpty) {
      return 0;
    }
    const ref = this._nextRef++;
    this._childrenByRef.set(ref, list);
    if (Number.isInteger(options.frameId)) {
      const set = this._refsByFrame.get(options.frameId) || new Set();
      set.add(ref);
      this._refsByFrame.set(options.frameId, set);
    }
    return ref;
  }

  getChildren(ref) {
    return this._childrenByRef.get(ref) || [];
  }

  setChildren(ref, children) {
    if (!this._childrenByRef.has(ref)) {
      return;
    }
    const list = Array.isArray(children) ? children : [];
    this._childrenByRef.set(ref, list);
  }

  clearFrame(frameId) {
    const refs = this._refsByFrame.get(frameId);
    if (!refs) {
      return;
    }
    for (const ref of refs) {
      this._childrenByRef.delete(ref);
    }
    this._refsByFrame.delete(frameId);
  }

  clearAll() {
    this._childrenByRef.clear();
    this._refsByFrame.clear();
  }
}

module.exports = {
  VariableStore
};
