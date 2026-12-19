import ts from 'typescript';
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { extname, join, relative, resolve, sep } from 'node:path';

// Fail closed. Scan every module, including modules added in future PRs.
const root = process.cwd();
const source = resolve(root, 'src');
const modules = resolve(source, 'modules');
const generated = resolve(source, 'generated');
const failures = new Set();
const graph = new Map();
const inspected = new Set();
const extensions = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.mjs', '.cjs']);
const inside = (file, dir) => file === dir || file.startsWith(dir + sep);
const label = file => relative(root, file).split(sep).join('/');
const isSource = file => extensions.has(extname(file)) && !file.endsWith('.d.ts');

if (!existsSync(modules)) throw new Error('Missing src/modules; architecture scan cannot run');
const configFile = ts.readConfigFile(resolve(root, 'tsconfig.json'), ts.sys.readFile);
if (configFile.error) throw new Error(ts.flattenDiagnosticMessageText(configFile.error.messageText, '\n'));
const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, root);
if (parsed.errors.length) throw new Error(parsed.errors.map(e => ts.flattenDiagnosticMessageText(e.messageText, '\n')).join('\n'));
const host = ts.createCompilerHost(parsed.options);
const contexts = readdirSync(modules, { withFileTypes: true }).filter(e => e.isDirectory() && !e.isSymbolicLink()).map(e => e.name).sort();
if (!contexts.length) throw new Error('No modules found; refusing to report a passing architecture gate');
const contextOf = file => {
  if (!inside(file, modules)) return null;
  const part = relative(modules, file).split(sep)[0];
  return contexts.includes(part) ? part : null;
};
const layerOf = file => {
  const context = contextOf(file);
  if (!context) return null;
  const part = relative(resolve(modules, context), file).split(sep)[0];
  return ['domain', 'application', 'infrastructure', 'presentation', 'contracts'].includes(part) ? part : null;
};
const publicEntry = (file, context) => {
  const path = relative(resolve(modules, context), file).split(sep).join('/');
  return ['index.ts', 'index.tsx', 'index.js'].includes(path) || path.startsWith('contracts/');
};
const walkFiles = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => {
  const file = join(dir, e.name);
  if (e.isSymbolicLink()) { failures.add(`Symlink in module tree: ${label(file)}`); return []; }
  return e.isDirectory() ? walkFiles(file) : e.isFile() && isSource(file) ? [realpathSync(file)] : [];
});
const startsLocal = spec => spec.startsWith('.') || spec.startsWith('@/');
const framework = spec => /^(?:@prisma\/|prisma(?:\/|$)|next(?:\/|$)|react(?:\/|$)|react-dom(?:\/|$))/.test(spec);
const prisma = (spec, resolved) => /^(?:@prisma\/|prisma(?:\/|$)|@\/generated\/prisma(?:\/|$)|@\/lib\/prisma(?:\/|$))/.test(spec) || !!resolved && (inside(resolved, generated) || label(resolved) === 'src/lib/prisma.ts');

function references(file) {
  const text = readFileSync(file, 'utf8');
  const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const refs = [];
  const record = (node, value, kind) => {
    const line = ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1;
    if (!value || !ts.isStringLiteralLike(value)) { failures.add(`Nonliteral ${kind}: ${label(file)}:${line}`); return; }
    refs.push({ spec: value.text, line });
  };
  const visit = node => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) record(node, node.moduleSpecifier, 'import/export');
    if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) record(node, node.moduleReference.expression, 'import-equals');
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === 'require'))) record(node, node.arguments.length === 1 ? node.arguments[0] : null, 'dynamic import/require');
    ts.forEachChild(node, visit);
  };
  visit(ast);
  return refs;
}
function resolveRef(file, spec, line) {
  const result = ts.resolveModuleName(spec, file, parsed.options, host).resolvedModule;
  if (!result) { if (startsLocal(spec)) failures.add(`Unresolved import: ${label(file)}:${line} -> ${spec}`); return null; }
  const target = realpathSync(result.resolvedFileName);
  if (startsLocal(spec) && !inside(target, source)) failures.add(`Local import escapes src: ${label(file)}:${line} -> ${spec}`);
  return inside(target, source) && isSource(target) ? target : null;
}
function check(file, spec, target, line) {
  const from = contextOf(file), to = target && contextOf(target);
  const layer = layerOf(file), targetLayer = target && layerOf(target);
  const location = `${label(file)}:${line} -> ${spec}`;
  if (from && to && from !== to && !publicEntry(target, to)) failures.add(`Cross-module private import: ${location}`);
  if (layer === 'domain' && (framework(spec) || prisma(spec, target) || target && !inside(target, resolve(modules, from, 'domain')))) failures.add(`Domain boundary: ${location}`);
  if (layer === 'application' && (framework(spec) || prisma(spec, target) || from === to && ['infrastructure', 'presentation'].includes(targetLayer))) failures.add(`Application boundary: ${location}`);
  if (layer === 'contracts' && (framework(spec) || prisma(spec, target) || from === to && ['infrastructure', 'presentation'].includes(targetLayer))) failures.add(`Contract boundary: ${location}`);
}
function load(file) {
  if (inspected.has(file)) return;
  inspected.add(file);
  if (inside(file, generated)) { graph.set(file, []); return; }
  const edges = [];
  for (const { spec, line } of references(file)) {
    const target = resolveRef(file, spec, line);
    check(file, spec, target, line);
    if (target) { edges.push(target); load(target); }
  }
  graph.set(file, edges);
}
for (const context of contexts) {
  const dir = resolve(modules, context);
  const files = walkFiles(dir);
  if (!files.length) failures.add(`Empty module: ${context}`);
  for (const file of files) load(file);
}
// Follow dependency chains through shared helpers, but do not mistake a public
// entry point's own private implementation for a consumer's private import.
for (const file of inspected) {
  if (!['domain', 'application', 'contracts'].includes(layerOf(file))) continue;
  const seen = new Set([file]);
  const stack = [[file, [file]]];
  while (stack.length) {
    const [node, chain] = stack.pop();
    for (const next of graph.get(node) || []) {
      if (seen.has(next)) continue;
      seen.add(next);
      const origin = layerOf(file), context = contextOf(file);
      const other = contextOf(next);
      const path = [...chain, next].map(label).join(' -> ');
      // A shared helper is not a public API. Once an edge enters another
      // domain, its destination must be that domain's public boundary.
      if (other && other !== context && !contextOf(node) && !publicEntry(next, other)) {
        failures.add(`Transitive cross-module private import: ${path}`);
        continue;
      }
      const invalid = prisma('', next) || (context === other && (origin === 'domain' && layerOf(next) !== 'domain' || ['application', 'contracts'].includes(origin) && ['infrastructure', 'presentation'].includes(layerOf(next))));
      if (invalid) failures.add(`Transitive boundary: ${path}`);
      else if (!other || other === context) stack.push([next, [...chain, next]]);
      // Public cross-module entry points are intentionally opaque here;
      // their own dependencies are checked from their own module's roots.
    }
  }
}
const active = new Set(), done = new Set(), path = [];
function cycles(file) {
  if (active.has(file)) { failures.add(`Import cycle: ${[...path.slice(path.indexOf(file)), file].map(label).join(' -> ')}`); return; }
  if (done.has(file) || inside(file, generated)) return;
  active.add(file); path.push(file);
  for (const next of graph.get(file) || []) cycles(next);
  path.pop(); active.delete(file); done.add(file);
}
for (const file of graph.keys()) cycles(file);
if (failures.size) {
  console.error(`Module architecture gate FAILED: ${failures.size} finding(s) across ${contexts.length} module(s), ${inspected.size} source files`);
  for (const finding of [...failures].sort()) console.error(` - ${finding}`);
  process.exitCode = 1;
} else console.log(`Module architecture gate passed: ${contexts.length} module(s), ${inspected.size} source files inspected`);
