import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function upload({ env = process.env, run = spawnSync } = {}) {
  const key = env.APPS_IN_TOSS_API_KEY?.trim();
  if (!key) throw new Error('Set the GitHub repository secret APPS_IN_TOSS_API_KEY.');
  const file = 'salim-link.ait';
  const sha256 = createHash('sha256').update(readFileSync(file)).digest('hex');
  const result = run('./node_modules/.bin/ait', [
    'deploy', '--location', `./${file}`, '--api-key', key, '--scheme-only',
    '-m', `GitHub ${env.DEPLOY_SHA || 'local'} (run ${env.GITHUB_RUN_ID || 'local'})`,
  ], { encoding: 'utf8', env, timeout: 300_000, maxBuffer: 1024 * 1024 });
  if (result.error || result.status !== 0) {
    const detail = `${result.error?.message || ''}\n${result.stderr || ''}\n${result.stdout || ''}`.split(key).join('[REDACTED]');
    throw new Error(`Apps in Toss upload failed; no automatic retry.\n${detail}`);
  }
  const scheme = result.stdout?.match(/intoss-private:\/\/[^\s\u001b]+/)?.[0];
  if (!scheme) throw new Error('Upload returned no test scheme. Check the console before retrying; the bundle may already be uploaded.');
  const record = { appName: 'salim-link', apiBase: 'https://api.me-rojojun.dev/api/v1', commit: env.DEPLOY_SHA, sha256, scheme, released: false };
  writeFileSync('deployment-result.json', JSON.stringify(record, null, 2) + '\n');
  console.log(scheme);
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY,
    `## 미니앱 콘솔 업로드 완료\n\n커밋: \`${env.DEPLOY_SHA}\`\n\n테스트 스킴: \`${scheme}\`\n\nSHA-256: \`${sha256}\`\n\n콘솔 검토 요청·승인·출시는 별도입니다.\n`);
  return record;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { upload(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
