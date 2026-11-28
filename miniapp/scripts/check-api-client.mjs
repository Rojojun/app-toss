import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// 실제 클라이언트를 변환하고 환경별 API_BASE만 대체한다. 네트워크는 사용하지 않는다.
const source = (await readFile(new URL("../src/api/client.ts", import.meta.url), "utf8"))
  .replace('import { API_BASE } from "../config";', 'const API_BASE = "/api/v1";');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { request } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
const originalFetch = globalThis.fetch;
try {
  globalThis.fetch = async () => new Response("<html>Vite</html>", { headers: { "Content-Type": "text/html" } });
  await assert.rejects(request("/auth/toss/exchange"), error => error.code === "INVALID_API_RESPONSE");
  globalThis.fetch = async () => new Response("not json", { headers: { "Content-Type": "application/json" } });
  await assert.rejects(request("/me"), error => error.code === "INVALID_API_RESPONSE");
  globalThis.fetch = async (url) => {
    assert.equal(url, "/api/v1/me");
    return Response.json({ households: [] });
  };
  assert.deepEqual(await request("/me"), { households: [] });
  globalThis.fetch = async () => new Response(null, { status: 204 });
  assert.equal(await request("/households/1", { method: "DELETE" }), undefined);
  globalThis.fetch = async () => Response.json({ code: "OWNER_REQUIRED", message: "가구장 전용" }, { status: 403 });
  await assert.rejects(request("/me"), error => error.code === "OWNER_REQUIRED" && error.status === 403);
  console.log("API client: 5 checks passed");
} finally {
  globalThis.fetch = originalFetch;
}
