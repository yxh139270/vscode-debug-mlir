"use strict";

function createOperationDecoder() {
  return {
    id: "operation",
    match(variable) {
      return /mlir::Operation/.test(variable.type || "");
    },
    async decode(variable, ctx) {
      const expr = variable.expression || variable.name;
      const name = valueOrDefault(await ctx.evaluate(`${expr}->name`), "<unknown-op>");
      const results = valueOrDefault(await ctx.evaluate(`${expr}->results_count`), "0");
      const operands = valueOrDefault(await ctx.evaluate(`${expr}->operands_count`), "0");
      const attrs = valueOrDefault(await ctx.evaluate(`${expr}->attrs_summary`), "{}");
      const location = valueOrDefault(await ctx.evaluate(`${expr}->location`), "<unknown-loc>");

      return {
        name: variable.name,
        type: variable.type,
        value: `Operation(name="${name}")`,
        children: [
          { name: "name", value: name, children: [] },
          { name: "results", value: String(results), children: [] },
          { name: "operands", value: String(operands), children: [] },
          { name: "attributes", value: String(attrs), children: [] },
          { name: "location", value: String(location), children: [] }
        ]
      };
    }
  };
}

function valueOrDefault(raw, fallback) {
  const text = String(raw || "").trim();
  return text.length > 0 ? text : fallback;
}

module.exports = {
  createOperationDecoder
};
