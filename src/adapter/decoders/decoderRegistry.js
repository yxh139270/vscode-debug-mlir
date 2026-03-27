"use strict";

const { createSmallVectorDecoder } = require("./smallVectorDecoder");
const { createOperationDecoder } = require("./operationDecoder");
const { createAttributeDecoder } = require("./attributeDecoder");

class DecoderRegistry {
  constructor(decoders = []) {
    this.decoders = [...decoders];
  }

  match(variable) {
    return this.decoders.find((decoder) => decoder.match(variable)) || null;
  }

  async decode(variable, ctx) {
    const decoder = this.match(variable);
    if (!decoder) {
      return {
        name: variable.name,
        type: variable.type,
        value: String(variable.value || ""),
        children: []
      };
    }
    try {
      return await decoder.decode(variable, ctx);
    } catch (error) {
      return {
        name: variable.name,
        type: variable.type,
        value: `<decode-error: ${error.message}>`,
        children: []
      };
    }
  }
}

function createDefaultRegistry() {
  return new DecoderRegistry([
    createSmallVectorDecoder(),
    createOperationDecoder(),
    createAttributeDecoder()
  ]);
}

module.exports = {
  DecoderRegistry,
  createDefaultRegistry
};
