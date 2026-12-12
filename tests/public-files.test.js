import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkPublicFiles, publicFileProblem } from '../scripts/check-public-files.js';

test('public repository guard rejects forced secret/data additions and symlinks without exposing contents', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'public-files-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const git = args => execFileSync('git', args, { cwd: root, stdio: 'pipe' });
  git(['init', '-q']);
  await writeFile(path.join(root, '.gitignore'), '.env\nsecrets/\n');
  const blocked = ['.env', '.env.local', 'secrets/connection.json', 'exports/payload.json', 'session.har', 'test-results/output.txt', 'src/private.key'];
  for (const file of [...blocked, '.env.example', 'package.json', 'tests/fixture.js']) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), 'SYNTHETIC_CONTENT_MUST_NOT_APPEAR_IN_REPORT');
    git(['add', '-f', '--', file]);
  }
  const issues = checkPublicFiles(root);
  assert.deepEqual(issues.map(i => i.file).sort(), blocked.sort());
  assert.ok(!JSON.stringify(issues).includes('SYNTHETIC_CONTENT'));
  if (process.platform !== 'win32') {
    await symlink('.env', path.join(root, 'linked-config'));
    git(['add', 'linked-config']);
    assert.ok(checkPublicFiles(root).some(i => i.file === 'linked-config'));
  }
  assert.ok(publicFileProblem('module', '160000'));
  assert.ok(publicFileProblem('SeCrEtS/data.json'));
});
