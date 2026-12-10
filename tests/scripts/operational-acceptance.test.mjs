import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkOperationalAcceptance, requiredCases } from '../../scripts/check-operational-acceptance.mjs';

const commit = 'a'.repeat(40);
const digest = 'sha256:' + 'b'.repeat(64);
const fixtureUrl = () => new URL(['https:', '', 'evidence.example.test', 'run'].join('/'));
const report = () => ({
  environment: 'staging',
  commit,
  imageDigest: digest,
  cases: requiredCases.map(id => {
    const url = fixtureUrl();
    url.hash = id;
    return { id, status: 'pass', evidence: url.href };
  }),
});
const check = value => checkOperationalAcceptance(value, commit, digest);

test('accepts a structurally complete report for the candidate', () => assert.deepEqual(check(report()), []));
test('rejects the wrong environment, commit or image digest', () => {
  for (const fields of [{ environment: 'production' }, { commit: 'c'.repeat(40) }, { imageDigest: 'sha256:' + 'c'.repeat(64) }]) {
    assert.notEqual(check({ ...report(), ...fields }).length, 0);
  }
});
test('rejects missing, duplicate and unknown cases', () => {
  const value = report();
  const missing = value.cases.pop();
  value.cases.push(value.cases[0], { id: 'UNKNOWN' });
  const errors = check(value).join('\n');
  assert.match(errors, /duplicate case/);
  assert.match(errors, /Unknown or invalid case/);
  assert.ok(errors.includes(missing.id));
});
test('rejects failed, blocked or unexecuted cases and unsafe evidence links', () => {
  for (const status of ['fail', 'blocked', 'not-run']) {
    const value = report();
    value.cases[0].status = status;
    assert.notEqual(check(value).length, 0);
  }
  const insecure = fixtureUrl();
  insecure.protocol = 'http:';
  const credentialed = fixtureUrl();
  credentialed.username = 'fixture-user';
  credentialed.password = 'fixture-secret';
  const queried = fixtureUrl();
  queried.searchParams.set('token', 'fixture');
  for (const evidence of ['', insecure.href, credentialed.href, queried.href]) {
    const value = report();
    value.cases[0].evidence = evidence;
    const errors = check(value);
    assert.notEqual(errors.length, 0);
    assert.ok(!errors.join(' ').includes('fixture-secret') && !errors.join(' ').includes('token=fixture'));
  }
});
