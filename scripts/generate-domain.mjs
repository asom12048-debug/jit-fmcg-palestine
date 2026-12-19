import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const namePattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
export function generateDomain(root, name) {
  if (!namePattern.test(name) || name.length > 48) throw new Error('Domain name must be lowercase kebab-case, 1-48 characters');
  const modules = resolve(root, 'src/modules');
  if (!existsSync(modules)) throw new Error('Missing src/modules; refusing to scaffold outside an existing modular project');
  const destination = resolve(modules, name);
  if (!destination.startsWith(modules + sep)) throw new Error('Unsafe destination');
  if (existsSync(destination)) throw new Error(`Domain already exists: ${name}`);
  const files = {
    'index.ts': `// Public API for ${name}. Export only stable contracts here.\nexport type { ${toPascal(name)}Id } from './contracts/public';\n`,
    'contracts/public.ts': `// Versioned public DTO types; never expose persistence entities.\nexport type ${toPascal(name)}Id = string & { readonly __domain: '${name}' };\n`,
    'domain/README.md': '# Domain\nPure invariants and value objects belong here. No framework or database imports.\n',
    'application/README.md': '# Application\nUse cases and ports belong here. Depend inward on domain, never on infrastructure.\n',
    'infrastructure/README.md': '# Infrastructure\nAdapters implement application ports and are composed at the edge.\n',
    'presentation/README.md': '# Presentation\nTranslate transport/UI input into application use cases; no business decisions here.\n',
    'README.md': `# ${name}\n\n## Ownership\nDocument business capabilities, aggregate ownership, data ownership and invariants before implementation.\n\n## Public contracts\nOnly export stable DTOs through contracts/public.ts and index.ts.\n\n## Tests and release gates\nAdd domain, contract, integration, idempotency and security tests appropriate to the use case. Run architecture gates before review.\n`,
  };
  // Exclusive directory creation and exclusive file writes avoid silent overwrite.
  mkdirSync(destination);
  try {
    for (const [path, content] of Object.entries(files)) {
      const target = join(destination, path);
      mkdirSync(resolve(target, '..'), { recursive: true });
      writeFileSync(target, content, { flag: 'wx' });
    }
  } catch (error) {
    rmSync(destination, { recursive: true, force: true });
    throw error;
  }
  return destination;
}
function toPascal(value) { return value.split('-').map(part => part[0].toUpperCase() + part.slice(1)).join(''); }
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3) { console.error('Usage: node scripts/generate-domain.mjs domain-name'); process.exitCode = 2; }
  else {
    try { console.log(`Created ${generateDomain(process.cwd(), process.argv[2])}`); }
    catch (error) { console.error(error.message); process.exitCode = 1; }
  }
}
