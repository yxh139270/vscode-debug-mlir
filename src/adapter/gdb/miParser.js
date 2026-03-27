"use strict";

function parseMiLine(line) {
  const input = String(line || "").trim();
  if (!input) {
    throw new Error("empty MI line");
  }

  const tokenMatch = input.match(/^(\d+)?([\^*+=~@&])(.*)$/);
  if (!tokenMatch) {
    throw new Error(`unrecognized MI line: ${input}`);
  }

  const token = tokenMatch[1] ? Number(tokenMatch[1]) : null;
  const prefix = tokenMatch[2];
  const payload = tokenMatch[3] || "";

  if (prefix === "^") {
    const parsed = parseClassAndResults(payload);
    return {
      kind: "result",
      token,
      class: parsed.className,
      results: parsed.results
    };
  }

  if (prefix === "*" || prefix === "+" || prefix === "=") {
    const parsed = parseClassAndResults(payload);
    return {
      kind: "async",
      token,
      asyncType: prefix,
      asyncClass: parsed.className,
      results: parsed.results
    };
  }

  return {
    kind: "stream",
    streamType: prefix,
    text: parseCString(payload)
  };
}

function parseClassAndResults(payload) {
  const comma = payload.indexOf(",");
  if (comma === -1) {
    return { className: payload, results: {} };
  }
  const className = payload.slice(0, comma);
  const cursor = makeCursor(payload.slice(comma + 1));
  const results = parseResultList(cursor);
  return { className, results };
}

function parseResultList(cursor) {
  const out = {};
  while (!cursor.done()) {
    const key = parseIdentifier(cursor);
    cursor.expect("=");
    out[key] = parseValue(cursor);
    if (cursor.peek() === ",") {
      cursor.next();
    } else {
      break;
    }
  }
  return out;
}

function parseValue(cursor) {
  const ch = cursor.peek();
  if (ch === '"') {
    return parseCString(cursor);
  }
  if (ch === "{") {
    cursor.next();
    if (cursor.peek() === "}") {
      cursor.next();
      return {};
    }
    const obj = parseResultList(cursor);
    cursor.expect("}");
    return obj;
  }
  if (ch === "[") {
    cursor.next();
    if (cursor.peek() === "]") {
      cursor.next();
      return [];
    }
    const list = [];
    while (!cursor.done()) {
      const entry = parseListEntry(cursor);
      list.push(entry);
      if (cursor.peek() === ",") {
        cursor.next();
        continue;
      }
      if (cursor.peek() === "]") {
        cursor.next();
        break;
      }
    }
    return list;
  }
  return parseBareWord(cursor);
}

function parseListEntry(cursor) {
  const start = cursor.pos;
  const id = parseIdentifier(cursor);
  if (cursor.peek() === "=") {
    cursor.next();
    const value = parseValue(cursor);
    return { [id]: value };
  }
  cursor.pos = start;
  return parseValue(cursor);
}

function parseIdentifier(cursor) {
  let out = "";
  while (!cursor.done()) {
    const ch = cursor.peek();
    if (/[A-Za-z0-9_.\-]/.test(ch)) {
      out += ch;
      cursor.next();
      continue;
    }
    break;
  }
  if (!out) {
    throw new Error(`expected identifier at ${cursor.pos}`);
  }
  return out;
}

function parseBareWord(cursor) {
  let out = "";
  while (!cursor.done()) {
    const ch = cursor.peek();
    if (ch === "," || ch === "]" || ch === "}") {
      break;
    }
    out += ch;
    cursor.next();
  }
  return out;
}

function parseCString(inputOrCursor) {
  const cursor = typeof inputOrCursor === "string" ? makeCursor(inputOrCursor) : inputOrCursor;
  cursor.expect('"');
  let out = "";
  while (!cursor.done()) {
    const ch = cursor.next();
    if (ch === '"') {
      return out;
    }
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    const escaped = cursor.next();
    switch (escaped) {
      case "n":
        out += "\n";
        break;
      case "t":
        out += "\t";
        break;
      case "r":
        out += "\r";
        break;
      case "\\":
        out += "\\";
        break;
      case '"':
        out += '"';
        break;
      default:
        out += escaped;
        break;
    }
  }
  throw new Error("unterminated string");
}

function makeCursor(text) {
  return {
    src: text,
    pos: 0,
    done() {
      return this.pos >= this.src.length;
    },
    peek() {
      return this.src[this.pos];
    },
    next() {
      const ch = this.src[this.pos];
      this.pos += 1;
      return ch;
    },
    expect(ch) {
      const got = this.next();
      if (got !== ch) {
        throw new Error(`expected "${ch}", got "${got}" at ${this.pos - 1}`);
      }
    }
  };
}

module.exports = {
  parseMiLine
};
