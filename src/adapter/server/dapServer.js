"use strict";

class DAPServer {
  constructor(input, output, session) {
    this.input = input;
    this.output = output;
    this.session = session;
    this._seq = 1;
    this._buffer = Buffer.alloc(0);

    this.session.on("event", (evt) => {
      this._send({
        seq: this._seq++,
        type: "event",
        event: evt.event,
        body: evt.body || {}
      });
    });
  }

  start() {
    this.input.on("data", (chunk) => {
      this._buffer = Buffer.concat([this._buffer, Buffer.from(chunk)]);
      this._drain();
    });
  }

  _drain() {
    while (true) {
      const headerEnd = this._buffer.indexOf("\r\n\r\n");
      if (headerEnd === -1) {
        return;
      }
      const headerText = this._buffer.slice(0, headerEnd).toString("utf8");
      const contentLength = parseContentLength(headerText);
      if (contentLength == null) {
        this._buffer = this._buffer.slice(headerEnd + 4);
        continue;
      }
      const total = headerEnd + 4 + contentLength;
      if (this._buffer.length < total) {
        return;
      }
      const payload = this._buffer.slice(headerEnd + 4, total).toString("utf8");
      this._buffer = this._buffer.slice(total);
      this._handlePayload(payload).catch((error) => {
        this._send({
          seq: this._seq++,
          type: "event",
          event: "output",
          body: {
            category: "stderr",
            output: `${error.message}\n`
          }
        });
      });
    }
  }

  async _handlePayload(payload) {
    const request = JSON.parse(payload);
    if (request.type !== "request") {
      return;
    }
    try {
      const body = await this.session.handleRequest(request.command, request.arguments || {});
      this._send({
        seq: this._seq++,
        type: "response",
        request_seq: request.seq,
        success: true,
        command: request.command,
        body: body || {}
      });
    } catch (error) {
      this._send({
        seq: this._seq++,
        type: "response",
        request_seq: request.seq,
        success: false,
        command: request.command,
        message: error.message,
        body: { error: error.message }
      });
    }
  }

  _send(message) {
    const body = Buffer.from(JSON.stringify(message), "utf8");
    const header = Buffer.from(`Content-Length: ${body.length}\r\n\r\n`, "utf8");
    this.output.write(Buffer.concat([header, body]));
  }
}

function parseContentLength(headerText) {
  for (const line of headerText.split("\r\n")) {
    const [name, rawValue] = line.split(":");
    if (!name || typeof rawValue === "undefined") {
      continue;
    }
    if (name.toLowerCase() === "content-length") {
      const n = Number.parseInt(rawValue.trim(), 10);
      return Number.isNaN(n) ? null : n;
    }
  }
  return null;
}

module.exports = {
  DAPServer
};
