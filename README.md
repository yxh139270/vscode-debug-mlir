# MLIR Debug Adapter (MVP)

Custom VSCode debug extension for MLIR-based compiler projects.  
Debugger type: `mlir-cppdbg`

## What It Does

- Uses a custom debug adapter with GDB/MI transport.
- Decodes selected MLIR/LLVM values into readable tree nodes in Variables view:
  - `llvm::SmallVector<T>`
  - `mlir::Operation*`
  - `mlir::Attribute`

## Install and Run (Development)

1. Open this folder in VSCode.
2. Press `F5` to launch Extension Development Host.
3. Use a launch config with `"type": "mlir-cppdbg"`.

## Launch Example

```json
{
  "name": "MLIR C++ Debug",
  "type": "mlir-cppdbg",
  "request": "launch",
  "program": "${workspaceFolder}/build/bin/my-mlir-tool",
  "cwd": "${workspaceFolder}",
  "args": []
}
```

## Settings

- `mlirDebug.maxChildren` (default: `200`)
- `mlirDebug.evalTimeoutMs` (default: `80`)
- `mlirDebug.enableOperationDecoder` (default: `true`)
- `mlirDebug.enableAttributeDecoder` (default: `true`)
