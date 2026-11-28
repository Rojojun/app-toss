import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/stock-adjustment.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { adjustedStock } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
const cases = [
  [10, 1, 1, 11], [10, 1, -1, 9], [10, 3, 1, 13], [10, 3, -1, 7],
  [0, 1, -1, null], [2, 3, -1, null], [3, 3, -1, 0], [0, 1, 1, 1],
  [10, 0, 1, null], [10, -1, 1, null], [10, 1.5, 1, null],
  [2147483647, 1, 1, null], [10000, 1, -1, 9999], [20000, 1, 1, 20001],
];
for (const [current, amount, direction, expected] of cases) assert.equal(adjustedStock(current, amount, direction), expected);
console.log(`Stock adjustment: ${cases.length} checks passed`);
