"use strict";

function createAttributeDecoder() {
  return {
    id: "attribute",
    match(variable) {
      return /mlir::Attribute/.test(variable.type || "");
    },
    async decode(variable, ctx) {
      const expr = variable.expression || variable.name;
      const kind = valueOrDefault(await ctx.evaluate(`${expr}.kind`), "UnknownAttr");
      const summary = valueOrDefault(await ctx.evaluate(`${expr}.summary`), "<unavailable>");
      const pairs = valueOrDefault(await ctx.evaluate(`${expr}.pairs`), "");

      const children = [];
      if (pairs) {
        for (const part of pairs.split(",")) {
          const [k, v] = part.split("=");
          if (!k || typeof v === "undefined") {
            continue;
          }
          children.push({
            name: k.trim(),
            value: v.trim(),
            children: []
          });
        }
      }

      return {
        name: variable.name,
        type: variable.type,
        value: `Attribute(kind=${kind}, value=${summary})`,
        children
      };
    }
  };
}

function valueOrDefault(raw, fallback) {
  const text = String(raw || "").trim();
  return text.length > 0 ? text : fallback;
}

module.exports = {
  createAttributeDecoder
};
