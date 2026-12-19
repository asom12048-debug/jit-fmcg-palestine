import ts from 'typescript';
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';

const root = process.cwd();
const sourceRoot = resolve(root, 'src');
const ordersRoot = resolve(sourceRoot, 'modules/orders');
const failures = new Set();
const graph = new Map();
const examined = new Set();
const extensions = ['.ts', '.tsx', '.mts', '.cts', '.js', '.mjs', '.cjs'];
const normalized = path => relative(root, path).split(sep).join('/');
const inside = (path, dir) => path === dir || path.startsWith(dir + sep);
const domain = resolve(ordersRoot, 'domain');
const application = resolve(ordersRoot, 'application');
const infrastructure = resolve(ordersRoot, 'infrastructure');
const presentation = resolve(ordersRoot, 'presentation');
const generated = resolve(sourceRoot, 'generated');

function files(dir) {
  if (!existsSync(dir)) throw new Error(`Missing directory: ${dir}`);
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = join(dir, entry.name);
    return entry.isDirectory() ? files(file) : extensions.includes(extname(file)) && !file.endsWith('.d.ts') ? [resolve(file)] : [];
  });
}
function resolveLocal(from, specifier) {
  let base;
  if (specifier.startsWith('@/')) base = resolve(sourceRoot, specifier.slice(2));
  else if (specifier.startsWith('.')) base = resolve(dirname(from), specifier);
  else return null;
  for (const candidate of [base, ...extensions.map(ext => base + ext), ...extensions.map(ext => join(base, 'index' + ext))]) {
    if (existsSync(candidate) && extensions.includes(extname(candidate))) {
      const path = realpathSync(candidate);
      if (!inside(path, sourceRoot)) { failures.add(`Import escapes src: ${normalized(from)} -> ${specifier}`); return null; }
      return path;
    }
  }
  failures.add(`Unresolved local import: ${normalized(from)} -> ${specifier}`);
  return null;
}
function dependencies(file) {
  const text = readFileSync(file, 'utf8');
  const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found = [];
  const record = (node, literal, kind) => {
    if (!literal || !ts.isStringLiteralLike(literal)) {
      failures.add(`Nonliteral ${kind}: ${normalized(file)}:${ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1}`);
      return;
    }
    found.push(literal.text);
  };
  const visit = node => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier) record(node, node.moduleSpecifier, 'import/export');
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      record(node, node.moduleReference.expression, 'import-equals');
    } else if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === 'require')) {
        record(node, node.arguments.length === 1 ? node.arguments[0] : null, 'dynamic import/require');
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(ast);
  return found;
}
function forbidden(file, specifier, resolved) {
  const prisma = /^(?:@prisma\/|prisma$|@\/generated\/prisma|@\/lib\/prisma)/.test(specifier) || (resolved && (inside(resolved, generated) || normalized(resolved) === 'src/lib/prisma.ts'));
  if (inside(file, domain)) {
    if (prisma || /^(?:next(?:\/|$)|react(?:\/|$))/.test(specifier) || (resolved && !inside(resolved, domain))) {
      failures.add(`Domain boundary: ${normalized(file)} -> ${specifier}`);
    }
  }
  if (inside(file, application)) {
    if (prisma || (resolved && (inside(resolved, infrastructure) || inside(resolved, presentation))) || /^(?:next(?:\/|$)|react(?:\/|$))/.test(specifier)) {
      failures.add(`Application boundary: ${normalized(file)} -> ${specifier}`);
    }
  }
}
function load(file) {
  if (examined.has(file)) return;
  examined.add(file);
  // Generated Prisma is third-party output, not project-authored architecture.
  // Still record edges INTO it so domain/application transitive leakage is detected.
  if (inside(file, generated)) { graph.set(file, []); return; }
  const edges = [];
  for (const specifier of dependencies(file)) {
    const resolved = resolveLocal(file, specifier);
    forbidden(file, specifier, resolved);
    if (resolved) { edges.push(resolved); load(resolved); }
    else if (inside(file, domain) || inside(file, application)) {
      if (/^(?:@prisma\/|next(?:\/|$)|react(?:\/|$))/.test(specifier)) failures.add(`Forbidden external dependency: ${normalized(file)} -> ${specifier}`);
    }
  }
  graph.set(file, edges);
}
for (const file of files(ordersRoot)) load(file);
const roots = [...graph.keys()].filter(file => inside(file, domain) || inside(file, application));
const prismaTarget = file => inside(file, generated) || normalized(file) === 'src/lib/prisma.ts';
for (const entry of roots) {
  const seen = new Set();
  const walk = (node, chain) => {
    if (seen.has(node)) return;
    seen.add(node);
    if (prismaTarget(node)) failures.add(`Transitive Prisma dependency: ${chain.map(normalized).join(' -> ')}`);
    for (const next of graph.get(node) || []) walk(next, [...chain, next]);
  };
  walk(entry, [entry]);
}
const visiting = new Set();
const visited = new Set();
const stack = [];
function cycles(node) {
  if (inside(node, generated)) return;
  if (visiting.has(node)) {
    const at = stack.indexOf(node);
    failures.add(`Dependency cycle: ${[...stack.slice(at), node].map(normalized).join(' -> ')}`);
    return;
  }
  if (visited.has(node)) return;
  visiting.add(node); stack.push(node);
  for (const next of graph.get(node) || []) cycles(next);
  stack.pop(); visiting.delete(node); visited.add(node);
}
for (const file of graph.keys()) cycles(file);
if (failures.size) {
  console.error(`Architecture gate failed (${failures.size} findings):`);
  for (const failure of [...failures].sort()) console.error(` - ${failure}`);
  process.exitCode = 1;
} else console.log(`Architecture gate passed: ${examined.size} source files inspected.`);
