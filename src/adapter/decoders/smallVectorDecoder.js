"use strict";

function createSmallVectorDecoder() {
  return {
    id: "small-vector",
    match(variable) {
      return /llvm::SmallVector/.test(variable.type || "");
    },
    async decode(variable, ctx) {
      const expr = variable.expression || variable.name;
      const size = toNonNegativeInt(await ctx.evaluate(`${expr}.size()`));
      const capacity = toNonNegativeInt(await ctx.evaluate(`${expr}.capacity()`));
      const limit = Math.min(size, Math.max(0, ctx.maxChildren || 200));
      const typeArg = extractTypeArg(variable.type || "");
      const children = [];
      for (let i = 0; i < limit; i += 1) {
        const val = await ctx.evaluate(`${expr}[${i}]`);
        children.push({
          name: `[${i}]`,
          value: valueOrUnknown(val),
          type: typeArg,
          children: []
        });
      }
      if (size > limit) {
        children.push({
          name: "...",
          value: `truncated ${size - limit} items`,
          children: []
        });
      }
      return {
        name: variable.name,
        type: variable.type,
        value: `SmallVector<${typeArg}>(size=${size}, capacity=${capacity})`,
        children
      };
    }
  };
}

function extractTypeArg(typeName) {
  const match = String(typeName).match(/SmallVector<(.+)>/);
  return match ? match[1].trim() : "T";
}

function toNonNegativeInt(raw) {
  const n = Number.parseInt(String(raw), 10);
  if (Number.isNaN(n) || n < 0) {
    return 0;
  }
  return n;
}

function valueOrUnknown(value) {
  const text = String(value);
  return text.length > 0 ? text : "<unavailable>";
}

module.exports = {
  createSmallVectorDecoder
};
