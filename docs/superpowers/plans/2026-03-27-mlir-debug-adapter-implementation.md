# MLIR Debug Adapter MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a VSCode extension with a custom `mlir-cppdbg` debug adapter (GDB/MI backend) that renders `SmallVector`, `Operation*`, and `Attribute` as readable variable trees.

**Architecture:** A TypeScript VSCode extension hosts a `LoggingDebugSession` implementation and an internal serialized MI client. Variable decoding is handled by a registry of decoders that produce a normalized tree model mapped to DAP variables with lazy expansion and frame-scoped caches.

**Tech Stack:** TypeScript, Node.js, VSCode Extension API, vscode-debugadapter, GDB/MI, Vitest

---

### Task 1: Bootstrap Extension Workspace

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.vscodeignore`
- Create: `src/extension.ts`
- Create: `src/adapter/main.ts`
- Create: `src/test/setup.ts`

- [ ] **Step 1: Write failing bootstrap test**

```ts
// src/test/bootstrap.test.ts
import { describe, it, expect } from "vitest";
import { EXTENSION_ID } from "../extension";

describe("bootstrap", () => {
  it("exports extension id", () => {
    expect(EXTENSION_ID).toBe("xuehua.mlir-debug");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/test/bootstrap.test.ts`  
Expected: FAIL (`Cannot find module` for `extension`)

- [ ] **Step 3: Add minimal extension/project scaffold**

```ts
// src/extension.ts
export const EXTENSION_ID = "xuehua.mlir-debug";
export function activate() {}
export function deactivate() {}
```

```ts
// src/adapter/main.ts
import { DebugSession } from "vscode-debugadapter";
import { MlirDebugSession } from "./mlirDebugSession";
DebugSession.run(MlirDebugSession);
```

- [ ] **Step 4: Run bootstrap test to pass**

Run: `npm test -- src/test/bootstrap.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add package.json tsconfig.json .vscodeignore src/extension.ts src/adapter/main.ts src/test/setup.ts src/test/bootstrap.test.ts
git commit -m "chore: bootstrap mlir debug extension project"
```

### Task 2: Implement GDB/MI Client Core

**Files:**
- Create: `src/adapter/gdb/miProtocol.ts`
- Create: `src/adapter/gdb/miParser.ts`
- Create: `src/adapter/gdb/miClient.ts`
- Test: `src/test/miParser.test.ts`
- Test: `src/test/miClientQueue.test.ts`

- [ ] **Step 1: Write failing parser test**

```ts
// src/test/miParser.test.ts
import { describe, it, expect } from "vitest";
import { parseMiLine } from "../adapter/gdb/miParser";

describe("mi parser", () => {
  it("parses result record", () => {
    const rec = parseMiLine('12^done,bkpt={number="1"}');
    expect(rec.kind).toBe("result");
    expect(rec.token).toBe(12);
  });
});
```

- [ ] **Step 2: Run parser test to fail**

Run: `npm test -- src/test/miParser.test.ts`  
Expected: FAIL (`parseMiLine` not implemented)

- [ ] **Step 3: Implement parser + serialized command queue**

```ts
// src/adapter/gdb/miClient.ts (core shape)
export class MIClient {
  enqueue(command: string, timeoutMs = 1000): Promise<MIResultRecord> {
    // serial queue, tokenized commands, timeout rejection
  }
}
```

- [ ] **Step 4: Add queue behavior test and pass**

Run: `npm test -- src/test/miParser.test.ts src/test/miClientQueue.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/adapter/gdb src/test/miParser.test.ts src/test/miClientQueue.test.ts
git commit -m "feat: add gdb mi parser and serialized client queue"
```

### Task 3: Define Decoded Variable Model and Store

**Files:**
- Create: `src/adapter/types.ts`
- Create: `src/adapter/model/variableStore.ts`
- Test: `src/test/variableStore.test.ts`

- [ ] **Step 1: Write failing store behavior test**

```ts
import { describe, it, expect } from "vitest";
import { VariableStore } from "../adapter/model/variableStore";

describe("variable store", () => {
  it("allocates and resolves references", () => {
    const s = new VariableStore();
    const ref = s.registerChildren([{ name: "x", value: "1", children: [] }]);
    expect(ref).toBeGreaterThan(0);
    expect(s.getChildren(ref)).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run failing test**

Run: `npm test -- src/test/variableStore.test.ts`  
Expected: FAIL (class missing)

- [ ] **Step 3: Implement value model + store**

```ts
export interface DecodedNode {
  name: string;
  value: string;
  type?: string;
  children?: DecodedNode[];
}
```

- [ ] **Step 4: Run test to pass**

Run: `npm test -- src/test/variableStore.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/adapter/types.ts src/adapter/model/variableStore.ts src/test/variableStore.test.ts
git commit -m "feat: add decoded value model and variable store"
```

### Task 4: Implement Decoder Registry + MVP Decoders

**Files:**
- Create: `src/adapter/decoders/decoderRegistry.ts`
- Create: `src/adapter/decoders/smallVectorDecoder.ts`
- Create: `src/adapter/decoders/operationDecoder.ts`
- Create: `src/adapter/decoders/attributeDecoder.ts`
- Test: `src/test/decoders.test.ts`

- [ ] **Step 1: Write failing decoder selection tests**

```ts
expect(registry.match({ type: "llvm::SmallVector<int>" })?.id).toBe("small-vector");
expect(registry.match({ type: "mlir::Operation *" })?.id).toBe("operation");
```

- [ ] **Step 2: Run failing tests**

Run: `npm test -- src/test/decoders.test.ts`  
Expected: FAIL (registry/decoders missing)

- [ ] **Step 3: Implement decoders with graceful fallback**

```ts
// smallVectorDecoder.ts
// parse size/capacity pointers via MI expressions and emit children [0..n-1]
```

```ts
// operationDecoder.ts
// emit children: name, results, operands, attributes, location
```

```ts
// attributeDecoder.ts
// emit kind summary + subtype children when recognizable
```

- [ ] **Step 4: Run decoder tests**

Run: `npm test -- src/test/decoders.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/adapter/decoders src/test/decoders.test.ts
git commit -m "feat: add mlir value decoders and registry"
```

### Task 5: Implement `MlirDebugSession` DAP Wiring

**Files:**
- Create: `src/adapter/mlirDebugSession.ts`
- Modify: `src/adapter/main.ts`
- Test: `src/test/sessionVariables.test.ts`

- [ ] **Step 1: Write failing session variable mapping test**

```ts
expect(variables.body.variables.find((v) => v.name === "op")?.value).toContain("Operation(");
```

- [ ] **Step 2: Run failing test**

Run: `npm test -- src/test/sessionVariables.test.ts`  
Expected: FAIL (`MlirDebugSession` missing behavior)

- [ ] **Step 3: Implement DAP request handlers**

```ts
protected async variablesRequest(
  response: DebugProtocol.VariablesResponse,
  args: DebugProtocol.VariablesArguments
): Promise<void> {
  // locals fetch -> decode -> map to DAP Variable with variablesReference
}
```

- [ ] **Step 4: Run targeted tests**

Run: `npm test -- src/test/sessionVariables.test.ts src/test/decoders.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/adapter/mlirDebugSession.ts src/adapter/main.ts src/test/sessionVariables.test.ts
git commit -m "feat: wire dap session with mlir-aware variable rendering"
```

### Task 6: VSCode Contribution, Example Launch, and Verification

**Files:**
- Modify: `package.json`
- Create: `.vscode/launch.json`
- Create: `README.md`
- Create: `src/test/smokeConfig.test.ts`

- [ ] **Step 1: Write failing config test**

```ts
expect(pkg.contributes.debuggers[0].type).toBe("mlir-cppdbg");
```

- [ ] **Step 2: Run failing test**

Run: `npm test -- src/test/smokeConfig.test.ts`  
Expected: FAIL (missing debugger contribution)

- [ ] **Step 3: Add debugger contribution and docs**

```json
{
  "contributes": {
    "debuggers": [
      {
        "type": "mlir-cppdbg",
        "label": "MLIR C++ Debug",
        "program": "./out/adapter/main.js",
        "languages": ["cpp", "c"]
      }
    ]
  }
}
```

- [ ] **Step 4: Full verification**

Run:
- `npm run build`
- `npm test`

Expected:
- TypeScript compile succeeds
- All tests pass

- [ ] **Step 5: Commit**

```bash
git add package.json .vscode/launch.json README.md src/test/smokeConfig.test.ts
git commit -m "feat: contribute mlir-cppdbg debugger and usage docs"
```

## Spec Coverage Check

- Custom debugger type and extension scaffolding: Task 1 + Task 6.
- Internal GDB/MI client with queue/timeout: Task 2.
- Variable model + expandable references: Task 3 + Task 5.
- `SmallVector`/`Operation*`/`Attribute` decoding: Task 4 + Task 5.
- Fallback behavior and limits: Task 4 + Task 5 tests.
- MVP testing strategy (unit + smoke): Tasks 1-6 test files and verification commands.

## Placeholder Scan

- No `TODO`/`TBD` placeholders.
- Each coding task includes explicit files, commands, and concrete snippets.

## Type Consistency Check

- Debugger type: `mlir-cppdbg` used consistently.
- Session class: `MlirDebugSession`.
- Shared node model: `DecodedNode`.
- Store API: `registerChildren/getChildren`.
