import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const baselinePath = join(root, 'comment-baseline.json');
const scannedDirectories = ['src', 'tests', 'scripts'];
const scannedRootFiles = ['server.mjs', 'vite.config.ts', 'tsconfig.json', 'tsconfig.app.json', 'tsconfig.node.json'];
const scriptExtensions = new Set(['.ts', '.tsx', '.mjs', '.js']);
const directive = /^\/[/*]\s*(oxlint-|eslint-|@ts-|#__PURE__|@__PURE__|@vite-ignore|\/ <reference )/;

export function listScannedFiles() {
  const walk = (directory) => readdirSync(join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return walk(path);
    return scriptExtensions.has(extname(entry.name)) || extname(entry.name) === '.css' ? [path] : [];
  });
  return [...scannedDirectories.flatMap(walk), ...scannedRootFiles].sort();
}

function scriptComments(path, source) {
  const kind = path.endsWith('.tsx') ? ts.ScriptKind.TSX : path.endsWith('.json') ? ts.ScriptKind.JSON : ts.ScriptKind.TS;
  const file = path.endsWith('.json')
    ? ts.parseJsonText(path, source)
    : ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, kind);
  const found = new Map();
  const collect = (position) => {
    for (const range of [...(ts.getLeadingCommentRanges(source, position) ?? []), ...(ts.getTrailingCommentRanges(source, position) ?? [])]) {
      found.set(range.pos, source.slice(range.pos, range.end));
    }
  };
  const visit = (node) => {
    if (node.kind === ts.SyntaxKind.JsxText) return;
    collect(node.pos);
    collect(node.end);
    for (const child of node.getChildren(file)) visit(child);
  };
  visit(file);
  return [...found].map(([position, text]) => ({ line: file.getLineAndCharacterOfPosition(position).line + 1, text }));
}

function cssComments(source) {
  const comments = [];
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (character === '"' || character === "'") {
      index = source.indexOf(character, index + 1);
      if (index === -1) break;
    } else if (character === '/' && source[index + 1] === '*') {
      const end = source.indexOf('*/', index + 2) + 2;
      comments.push({ line: source.slice(0, index).split('\n').length, text: source.slice(index, end) });
      index = end - 1;
    }
  }
  return comments;
}

export function bannedComments(path) {
  const source = readFileSync(join(root, path), 'utf8');
  const comments = path.endsWith('.css') ? cssComments(source) : scriptComments(path, source);
  return comments.filter(({ text }) => !directive.test(text)).sort((first, second) => first.line - second.line);
}

function readBaseline() {
  return JSON.parse(readFileSync(baselinePath, 'utf8'));
}

function main() {
  const update = process.argv.includes('--update');
  const baseline = readBaseline();
  const counts = Object.fromEntries(listScannedFiles().map((path) => [path, bannedComments(path)]).filter(([, comments]) => comments.length > 0));
  const problems = [];

  for (const [path, comments] of Object.entries(counts)) {
    const allowed = baseline[path] ?? 0;
    if (comments.length > allowed) {
      problems.push(`${path}: ${comments.length} comments, baseline allows ${allowed}. Delete the new ones; record a non-obvious decision in docs/adr/ and a known hack in a GitHub issue.`);
      for (const { line, text } of comments) problems.push(`  ${path}:${line} ${text.split('\n')[0]}`);
    }
  }
  const stale = Object.entries(baseline).filter(([path, allowed]) => (counts[path]?.length ?? 0) < allowed);

  if (update) {
    if (problems.length > 0) {
      console.error(problems.join('\n'));
      console.error('The baseline only ratchets down; it was not updated.');
      process.exit(1);
    }
    const tightened = Object.fromEntries(Object.entries(counts).map(([path, comments]) => [path, comments.length]));
    writeFileSync(baselinePath, `${JSON.stringify(tightened, null, 2)}\n`);
    console.log(`comment-baseline.json: ${Object.values(tightened).reduce((sum, count) => sum + count, 0)} comments in ${Object.keys(tightened).length} files.`);
    return;
  }

  for (const [path, allowed] of stale) {
    problems.push(`${path}: baseline allows ${allowed} comments but ${counts[path]?.length ?? 0} remain. Run npm run lint:comments -- --update to ratchet it down.`);
  }
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
}

if (process.argv[1] && relative(process.argv[1], fileURLToPath(import.meta.url)) === '') main();
