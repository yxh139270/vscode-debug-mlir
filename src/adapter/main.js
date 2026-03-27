"use strict";

const { DAPServer } = require("./server/dapServer");
const { MlirDebugSession } = require("./mlirDebugSession");

const session = new MlirDebugSession();
const server = new DAPServer(process.stdin, process.stdout, session);
server.start();
