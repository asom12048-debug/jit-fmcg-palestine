import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const requiredCases = Object.freeze([
  'STG-CASH', 'STG-CREDIT', 'STG-PHONE', 'STG-REPLAY',
  'AUTH-RETAILER', 'AUTH-DRIVER', 'AUTH-WAREHOUSE-READ', 'AUTH-WAREHOUSE-WRITE', 'AUTH-WAREHOUSE-EXPORT', 'AUTH-ACCOUNTANT',
  'DL-01', 'DL-02', 'DL-03', 'DL-04', 'DL-05', 'DL-06', 'DL-07', 'DL-08', 'DL-09', 'DL-10',
  'EX-PARTIAL', 'EX-RETURN', 'EX-DAMAGE', 'EX-CANCEL', 'EX-CORRECTION', 'EX-LEGACY',
  'DB-CONCURRENT', 'DB-RECONCILE', 'OPS-ALERT', 'OPS-DB-ROLES', 'OPS-RESTORE', 'OPS-ROLLBACK', 'OPS-OWNER',
]);
const commitPattern = /^[a-f0-9]{40}$/;
const digestPattern = /^sha256:[a-f0-9]{64}$/;
function isRecord(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function hasEvidence(value) {
  if (typeof value !== 'string' || value.length > 1024) return false;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password && !url.search; }
  catch { return false; }
}

// Structural validation only. An authorized reviewer must inspect each linked result.
export function checkOperationalAcceptance(report, expectedCommit, expectedDigest) {
  if (!commitPattern.test(expectedCommit ?? '') || !digestPattern.test(expectedDigest ?? '')) return ['Provide a full candidate commit and immutable image digest.'];
  if (!isRecord(report)) return ['Invalid acceptance report.'];
  const errors = [];
  if (report.environment !== 'staging' || report.commit !== expectedCommit || report.imageDigest !== expectedDigest) errors.push('Report must match staging and the exact candidate commit and image digest.');
  if (!Array.isArray(report.cases)) return [...errors, 'Missing case results.'];
  const seen = new Map();
  for (const entry of report.cases) {
    if (!isRecord(entry) || !requiredCases.includes(entry.id)) { errors.push('Unknown or invalid case.'); continue; }
    if (seen.has(entry.id)) { errors.push(`${entry.id}: duplicate case.`); continue; }
    seen.set(entry.id, entry);
  }
  for (const id of requiredCases) {
    const entry = seen.get(id);
    if (entry?.status !== 'pass' || !hasEvidence(entry.evidence)) errors.push(`${id}: requires a passing result and an HTTPS evidence link without credentials or query parameters.`);
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, commit, digest] = process.argv.slice(2);
  let errors;
  try { errors = checkOperationalAcceptance(JSON.parse(readFileSync(file, 'utf8')), commit, digest); }
  catch { errors = ['Cannot read acceptance report JSON.']; }
  if (errors.length) {
    for (const error of errors) console.error(error);
    process.exitCode = 1;
  } else console.log('Acceptance evidence is structurally complete. Review the linked results before approving release.');
}
