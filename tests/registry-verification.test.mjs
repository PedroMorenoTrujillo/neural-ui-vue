import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

// Replay only the read-only verification tail of the GitHub-hosted job.
const workflow = readFileSync(new URL('../.github/workflows/publish.yml', import.meta.url), 'utf8');
const parts = workflow.split(/^ +npm publish .*$/m);
assert.equal(parts.length, 2);
const verification = parts[1];
assert.ok(verification.trim().startsWith('for delay in '));
assert.doesNotMatch(verification, /npm\s+(?!view\s)/);
const mock = `
set -euo pipefail
version=1.0.0-beta.5
tag=beta
other=latest
previous=1.0.0-beta.1
EXPECTED=artifact
elapsed=0
sleep() { elapsed=$((elapsed + $1)); }
npm() {
  test "$1" = view && test "$2" = "@neural-ui/vue@$version" || return 2
  if (( elapsed < 180 )); then return 1; fi
  printf '%s\\n' "$RESPONSE"
}
`;
const metadata = {
  version: '1.0.0-beta.5',
  dist: { integrity: 'sha512-artifact' },
  'dist-tags': { beta: '1.0.0-beta.5', latest: '1.0.0-beta.1' },
};
const available = ['bash', 'jq'].every((bin) => spawnSync(bin, ['--version']).status === 0);
test(
  'The beta workflow tolerates registry propagation and rejects invalid metadata',
  {
    skip: available ? false : 'The publishing job runs on Ubuntu with bash and jq',
  },
  () => {
    for (const [result, expected] of [
      [metadata, 0],
      [{ ...metadata, version: '1.0.0-beta.4' }, 1],
      [{ ...metadata, dist: { integrity: 'sha512-other' } }, 1],
      [{ ...metadata, 'dist-tags': { ...metadata['dist-tags'], beta: '1.0.0-beta.4' } }, 1],
      [{ ...metadata, 'dist-tags': { ...metadata['dist-tags'], latest: metadata.version } }, 1],
      [{}, 1],
    ]) {
      const run = spawnSync('bash', ['--noprofile', '--norc', '-c', mock + verification], {
        env: { PATH: process.env.PATH, RESPONSE: JSON.stringify(result) },
        encoding: 'utf8',
        timeout: 5000,
      });
      assert.equal(run.status, expected, run.stderr);
    }
  },
);

test('The stable release verifies latest, preserves beta and rejects the wrong digest', {
  skip: available ? false : 'The publishing job runs on Ubuntu with bash and jq',
}, () => {
  const script = mock.replace('version=1.0.0-beta.5', 'version=1.0.0')
    .replace('tag=beta', 'tag=latest').replace('other=latest', 'other=beta')
    .replace('previous=1.0.0-beta.1', 'previous=1.0.0-beta.7');
  const stable = { ...metadata, version: '1.0.0', 'dist-tags': { beta: '1.0.0-beta.7', latest: '1.0.0' } };
  for (const [result, expected] of [
    [stable, 0],
    [metadata, 1],
    [{ ...stable, 'dist-tags': { beta: stable.version, latest: stable.version } }, 1],
    [{ ...stable, 'dist-tags': { beta: '1.0.0-beta.7', latest: '1.0.0-beta.7' } }, 1],
    [{ ...stable, dist: { integrity: 'sha512-other' } }, 1],
  ]) {
    const run = spawnSync('bash', ['--noprofile', '--norc', '-c', script + verification], {
      env: { PATH: process.env.PATH, RESPONSE: JSON.stringify(result) }, encoding: 'utf8', timeout: 5000,
    });
    assert.equal(run.status, expected, run.stderr);
  }
});
