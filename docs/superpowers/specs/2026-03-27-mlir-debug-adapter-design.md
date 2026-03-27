# MLIR VSCode Debug Adapter Design (MVP)

Date: 2026-03-27  
Status: Draft Approved in Conversation (ready for implementation planning)  
Owner: xuehua + Codex

## 1. Background and Goal

The target is to debug a compiler/toolchain built on MLIR, not to debug end-user runtime programs.

In VSCode debugging, default C++ variable rendering is not readable for key MLIR/LLVM data structures. We need a custom debug adapter so that during pass debugging, variables can be inspected in a direct and semantic way, including:

- `llvm::SmallVector<T>` shown like a normal vector with indexable children.
- `mlir::Operation*` shown with operation name and key IR fields.
- `mlir::Attribute` shown with attribute kind, names, and values.

The user explicitly chose:

- Use a custom Debug Adapter (`方案 3`) instead of `cppdbg` + pretty-printer only.
- Primary debugger backend is `gdb`.
- Focus on variable visualization for MLIR/Op/Attr in normal step-debug flow.

## 2. Scope

### In Scope (MVP)

- Build a VSCode extension that provides a custom debugger type (proposed: `mlir-cppdbg`).
- Implement a custom DAP session with internal GDB/MI client.
- Support semantic variable decoding for:
  - `llvm::SmallVector<T>`
  - `mlir::Operation*`
  - `mlir::Attribute` (plus common subclasses where practical)
- Preserve normal debug behavior: breakpoints, stepping, stack/scopes/variables.
- Fallback to raw value display when a decoder cannot resolve a value.

### Out of Scope (MVP)

- Graphical IR/pipeline visual editor.
- Full rewrite-trace timeline UI.
- LLDB backend in first version.
- Exhaustive coverage for every MLIR attribute/type subclass.

## 3. Approaches Considered

### A. `cppdbg` + GDB pretty-printers

- Lowest implementation cost.
- Good baseline readability improvement.
- Limited control over presentation and extension-specific behavior.

### B. VSCode panel + external MI polling

- Flexible UI.
- Higher complexity synchronizing with debug lifecycle.

### C. Custom Debug Adapter (Chosen)

- Highest control over variable model and DAP integration.
- Higher engineering cost, but aligns with long-term extensibility and user’s explicit preference.

## 4. Architecture

## 4.1 Components

1. `extension.ts`
- Registers commands and debugger contribution.
- Creates debug adapter descriptor/factory.

2. `MlirDebugSession` (DAP core)
- Handles DAP requests: initialize, launch/attach, threads, stackTrace, scopes, variables, continue/next/stepIn.
- Converts debugger state to DAP objects.

3. `MIClient`
- Spawns and controls GDB in MI2 mode.
- Parses async and result records.
- Provides serialized command queue with timeout.

4. `VariableStore`
- Manages `variablesReference` IDs.
- Holds frame-scoped decoded trees and LRU expression cache.

5. `DecoderRegistry` + decoders
- Type detection and dispatch.
- Concrete decoders:
  - `smallVectorDecoder`
  - `operationDecoder`
  - `attributeDecoder`

## 4.2 Data Flow

1. User hits breakpoint -> DAP `stopped`.
2. VSCode requests stack/scopes/variables.
3. Session fetches locals via MI.
4. For each variable:
- Try decoder registry by type/signature.
- If matched, decode into internal `DecodedNode` tree.
- If unmatched/failed/timeout, keep raw MI value.
5. Session maps nodes to DAP `Variable` entries and returns children via `variablesReference`.
6. On step/continue, frame cache is invalidated.

## 5. Display Contract (MVP)

## 5.1 `llvm::SmallVector<T>`

- Root value format: `SmallVector<T>(size=N, capacity=M)`
- Children:
  - `[0]` ... `[N-1]`
  - Child values decoded recursively
- Limits:
  - Max children from config (`mlirDebug.maxChildren`)

## 5.2 `mlir::Operation*`

- Root value format: `Operation(name="<op-name>")`
- Children order:
  1. `name`
  2. `results`
  3. `operands`
  4. `attributes`
  5. `location`

## 5.3 `mlir::Attribute`

- Root value format: `Attribute(kind=<kind>, value=<summary>)`
- Children:
  - Structured fields by concrete subtype
  - Examples:
    - `IntegerAttr.value`
    - `ArrayAttr[i]`
    - `DictionaryAttr["key"]`

## 6. Reliability and Performance

- Command execution model: strict serial MI queue.
- Decoder timeout per node: configurable (`mlirDebug.evalTimeoutMs`, default 80ms).
- Variables refresh budget target: <=120ms; on overrun, fallback to raw display.
- Recursion depth limit: 6.
- Child truncation limit: default 200 with explicit `... truncated` node.
- Decoder failure isolation: one node failure must not break full refresh.

## 7. User Configuration

- `mlirDebug.maxChildren` (default: 200)
- `mlirDebug.evalTimeoutMs` (default: 80)
- `mlirDebug.enableOperationDecoder` (default: true)
- `mlirDebug.enableAttributeDecoder` (default: true)

## 8. Repository/File Layout

- `package.json`
- `src/extension.ts`
- `src/adapter/mlirDebugSession.ts`
- `src/adapter/gdb/miClient.ts`
- `src/adapter/model/variableStore.ts`
- `src/adapter/decoders/smallVectorDecoder.ts`
- `src/adapter/decoders/operationDecoder.ts`
- `src/adapter/decoders/attributeDecoder.ts`
- `src/adapter/decoders/decoderRegistry.ts`
- `src/adapter/types.ts`
- `src/test/*`
- `.vscode/launch.json` (example)

## 9. Testing Strategy (MVP)

1. Unit tests
- Type matcher behavior.
- Decoder timeout and fallback.
- Variable tree truncation and recursion limit.

2. Integration smoke tests
- Launch dummy C++ binary with MLIR-like structures.
- Breakpoint hit -> verify variables tree includes decoded nodes.

3. Regression checks
- Raw C++ primitive variables unaffected.
- Step/continue clears stale references correctly.

## 10. Risks and Mitigations

1. ABI/layout variance across LLVM/MLIR versions
- Mitigation: keep decoders version-tolerant and gate by best-effort pattern checks.

2. MI response complexity and parser edge cases
- Mitigation: strict parser tests and command timeout/abort guards.

3. Performance under large IR objects
- Mitigation: child/depth limits + lazy expansion + fast fallback.

## 11. Milestones

1. Skeleton extension + custom debugger contribution.
2. MI client and minimal stepping pipeline.
3. `SmallVector` decoder.
4. `Operation*` decoder.
5. `Attribute` decoder (initial subtype set).
6. Tests and sample launch config.

## 12. Acceptance Criteria (MVP)

- VSCode can launch debug session using `mlir-cppdbg`.
- On breakpoint, `SmallVector` appears as indexed children in Variables view.
- On breakpoint, `Operation*` shows operation name and ordered children fields.
- On breakpoint, `Attribute` shows readable kind/value and expandable structure.
- Decoder errors do not break stepping or general variable inspection.
