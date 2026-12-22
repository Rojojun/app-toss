import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { upload } from './deploy-console.mjs';

const original = process.cwd();
const temp = mkdtempSync(join(tmpdir(), 'salim-deploy-check-'));
process.chdir(temp);
writeFileSync('salim-link.ait', 'test bundle');
const env = { APPS_IN_TOSS_API_KEY: 'fake-test-key', DEPLOY_SHA: 'a'.repeat(40), GITHUB_RUN_ID: '123', GITHUB_STEP_SUMMARY: join(temp, 'summary.md') };
try {
  await test('missing key fails without launching interactive CLI', () => {
    assert.throws(() => upload({ env: {}, run: () => assert.fail('CLI must not start') }), /APPS_IN_TOSS_API_KEY/);
  });
  await test('CLI failure is propagated, redacted and never retried', () => {
    let calls = 0;
    assert.throws(() => upload({ env, run: () => { calls++; return { status: 1, stderr: 'rejected fake-test-key' }; } }), e => e.message.includes('[REDACTED]') && !e.message.includes(env.APPS_IN_TOSS_API_KEY));
    assert.equal(calls, 1);
  });
  await test('missing scheme is not reported as successful upload', () => {
    assert.throws(() => upload({ env, run: () => ({ status: 0, stdout: 'OK' }) }), /may already be uploaded/);
  });
  await test('uploads the explicit bundle and records exact revision/checksum/test scheme only', () => {
    const scheme = 'intoss-private://appsintoss?_deploymentId=test-id';
    const result = upload({ env, run: (bin, args, options) => {
      assert.equal(bin, './node_modules/.bin/ait');
      assert.equal(args[args.indexOf('--location') + 1], './salim-link.ait');
      assert.equal(args[args.indexOf('--api-key') + 1], env.APPS_IN_TOSS_API_KEY);
      assert.equal(options.timeout, 300_000);
      return { status: 0, stdout: scheme + '\n' };
    } });
    assert.equal(result.scheme, scheme);
    assert.equal(result.commit, env.DEPLOY_SHA);
    assert.equal(result.sha256.length, 64);
    assert.equal(result.released, false);
    const json = readFileSync('deployment-result.json', 'utf8');
    assert.ok(!json.includes(env.APPS_IN_TOSS_API_KEY));
    assert.ok(readFileSync(env.GITHUB_STEP_SUMMARY, 'utf8').includes(scheme));
  });
} finally {
  process.chdir(original);
  rmSync(temp, { recursive: true, force: true });
}
