"use strict";

// This module documents MI record shapes used across the adapter.
// Kept as JS for zero-dependency runtime in this repository.

/**
 * @typedef {Object} MIResultRecord
 * @property {"result"} kind
 * @property {number|null} token
 * @property {string} class
 * @property {Record<string, any>} results
 */

/**
 * @typedef {Object} MIAsyncRecord
 * @property {"async"} kind
 * @property {number|null} token
 * @property {string} asyncType
 * @property {string} asyncClass
 * @property {Record<string, any>} results
 */

/**
 * @typedef {Object} MIStreamRecord
 * @property {"stream"} kind
 * @property {string} streamType
 * @property {string} text
 */

module.exports = {};
