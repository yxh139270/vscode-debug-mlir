"use strict";

/**
 * @typedef {Object} DecodedNode
 * @property {string} name
 * @property {string} value
 * @property {string=} type
 * @property {DecodedNode[]=} children
 */

function createDecodedNode({ name, value, type, children }) {
  return {
    name: String(name),
    value: String(value),
    type: type ? String(type) : undefined,
    children: Array.isArray(children) ? children : []
  };
}

module.exports = {
  createDecodedNode
};
