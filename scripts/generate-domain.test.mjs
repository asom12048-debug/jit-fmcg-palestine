import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateDomain } from './generate-domain.mjs';

function isolated(run) {
  const root = mkdtempSync(join(tmpdir(), 'zawada-domain-'));
  mkdirSync(join(root, 'src/modules'), { recursive: true });
  try { run(root); } finally { rmSync(root, { recursive: true, force: true }); }
}
test('generates a new bounded context with public contract, without Orders', () => isolated(root => {
  const target = generateDomain(root, 'sample-domain');
  assert.ok(existsSync(join(target, 'contracts/public.ts')));
  assert.ok(existsSync(join(target, 'domain/README.md')));
  assert.match(readFileSync(join(target, 'index.ts'), 'utf8'), /SampleDomainId/);
  assert.equal(existsSync(join(root, 'src/modules/orders')), false);
}));
test('refuses duplicate domains without altering files', () => isolated(root => {
  const target = generateDomain(root, 'inventory');
  const original = readFileSync(join(target, 'index.ts'), 'utf8');
  assert.throws(() => generateDomain(root, 'inventory'), /already exists/);
  assert.equal(readFileSync(join(target, 'index.ts'), 'utf8'), original);
}));
test('rejects traversal, casing, and empty names', () => isolated(root => {
  for (const name of ['../orders', 'Orders', '', 'foo/bar', 'a--b', '-bad']) {
    assert.throws(() => generateDomain(root, name), /name must/);
  }
}));
