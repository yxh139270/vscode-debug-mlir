"use strict";

const EXTENSION_ID = "xuehua.mlir-debug";

function activate(context) {
  let vscode;
  try {
    vscode = require("vscode");
  } catch {
    return;
  }

  const diagnose = vscode.commands.registerCommand("mlirDebug.diagnose", async () => {
    await vscode.window.showInformationMessage("MLIR Debug adapter is installed.");
  });

  context.subscriptions.push(diagnose);
}

function deactivate() {}

module.exports = {
  EXTENSION_ID,
  activate,
  deactivate
};
