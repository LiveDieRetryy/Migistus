import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';

const traverse = traverseModule.default || traverseModule;
const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.join(repositoryRoot, 'src');
const pageRoot = path.join(sourceRoot, 'pages');
const apiRoot = path.join(pageRoot, 'api');

async function exists(filePath) {
  try {
    return (await stat(filePath)).isFile();
  } catch {
    return false;
  }
}

async function resolveImport(importer, specifier) {
  const base = specifier.startsWith('@/')
    ? path.join(sourceRoot, specifier.slice(2))
    : specifier.startsWith('.')
      ? path.resolve(path.dirname(importer), specifier)
      : null;
  if (!base) return null;

  for (const candidate of [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    `${base}.jsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
    path.join(base, 'index.js'),
    path.join(base, 'index.jsx'),
  ]) {
    if (await exists(candidate)) return candidate;
  }
  return null;
}

async function listKingdomPages() {
  const entries = await readdir(path.join(pageRoot, 'kingdom'));
  const kingdom = entries
    .filter((entry) => /\.(?:js|jsx|ts|tsx)$/.test(entry)
      && entry[0] === entry[0].toLowerCase())
    .map((entry) => path.join(pageRoot, 'kingdom', entry));

  return [
    ...kingdom,
    path.join(pageRoot, 'moderation.tsx'),
    path.join(pageRoot, 'admin-login.tsx'),
    path.join(pageRoot, 'admin-first-login.tsx'),
    path.join(pageRoot, 'admin-forgot-password.tsx'),
    path.join(pageRoot, 'reset-password.tsx'),
    path.join(pageRoot, 'staff', '[role].tsx'),
  ];
}

async function collectDependencyGraph(seeds) {
  const visited = new Set();
  const pending = [...seeds];

  while (pending.length) {
    const file = pending.pop();
    if (visited.has(file)) continue;
    visited.add(file);

    const source = await readFile(file, 'utf8');
    const ast = parse(source, {
      sourceType: 'module',
      plugins: ['typescript', 'jsx', 'decorators-legacy'],
    });

    const imports = [];
    traverse(ast, {
      ImportDeclaration(importPath) {
        imports.push(importPath.node.source.value);
      },
      ExportNamedDeclaration(exportPath) {
        if (exportPath.node.source?.value) imports.push(exportPath.node.source.value);
      },
      CallExpression(callPath) {
        if (
          callPath.node.callee.type === 'Import'
          && callPath.node.arguments[0]?.type === 'StringLiteral'
        ) {
          imports.push(callPath.node.arguments[0].value);
        }
      },
    });

    for (const specifier of imports) {
      const resolved = await resolveImport(file, specifier);
      if (resolved && !visited.has(resolved)) pending.push(resolved);
    }
  }

  return [...visited].sort();
}

function extractApiReferences(source) {
  const references = [];
  const ast = parse(source, {
    sourceType: 'module',
    plugins: ['typescript', 'jsx', 'decorators-legacy'],
  });

  traverse(ast, {
    CallExpression(callPath) {
      const callee = callPath.node.callee;
      if (callee.type !== 'Identifier' || callee.name !== 'fetch') return;
      const argument = callPath.node.arguments[0];
      let reference = null;

      if (argument?.type === 'StringLiteral' && argument.value.startsWith('/api/')) {
        reference = argument.value;
      } else if (argument?.type === 'TemplateLiteral') {
        let raw = argument.quasis[0].value.raw;
        for (let index = 0; index < argument.expressions.length; index++) {
          const next = argument.quasis[index + 1].value.raw;
          if (raw.endsWith('/')) raw += ':dynamic';
          raw += next;
        }
        if (raw.startsWith('/api/')) reference = raw;
      }

      if (reference) references.push(reference.split('?')[0]);
    },
  });

  return references;
}

async function resolveApiRoute(route) {
  const segments = route.replace(/^\/api\//, '').split('/').filter(Boolean);
  let directory = apiRoot;

  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index];
    const isLast = index === segments.length - 1;
    const exactFile = path.join(directory, `${segment}.ts`);
    const exactDirectory = path.join(directory, segment);

    if (isLast && await exists(exactFile)) return exactFile;
    if (await exists(path.join(exactDirectory, 'index.ts')) && isLast) {
      return path.join(exactDirectory, 'index.ts');
    }

    if (await exists(exactFile)) return exactFile;
    if (isLast && await exists(path.join(exactDirectory, 'index.ts'))) {
      return path.join(exactDirectory, 'index.ts');
    }
    try {
      if ((await stat(exactDirectory)).isDirectory()) {
        directory = exactDirectory;
        continue;
      }
    } catch {
      // Continue with dynamic route matching.
    }

    try {
      const entries = await readdir(directory);
      const dynamicIndex = entries.find((entry) => entry.startsWith('[') && entry.endsWith('].ts'));
      const dynamicDirectory = entries.find((entry) => entry.startsWith('[') && entry.endsWith(']'));

      if (isLast && dynamicIndex) {
        const dynamicFile = path.join(directory, dynamicIndex);
        if (await exists(dynamicFile)) return dynamicFile;
      }
      if (dynamicDirectory) {
        const dynamicPath = path.join(directory, dynamicDirectory);
        if (isLast && await exists(path.join(dynamicPath, 'index.ts'))) {
          return path.join(dynamicPath, 'index.ts');
        }
        directory = dynamicPath;
      } else {
        directory = exactDirectory;
      }
    } catch {
      directory = exactDirectory;
    }
  }

  return null;
}

const seedPages = await listKingdomPages();
const dependencies = await collectDependencyGraph(seedPages);
const apiConsumers = new Map();

for (const file of dependencies) {
  if (!/\.(?:js|jsx|ts|tsx)$/.test(file)) continue;
  const references = extractApiReferences(await readFile(file, 'utf8'));
  for (const reference of references) {
    const consumers = apiConsumers.get(reference) || new Set();
    consumers.add(path.relative(repositoryRoot, file));
    apiConsumers.set(reference, consumers);
  }
}

const endpointRows = [];
const missingRoutes = [];
for (const [route, consumers] of [...apiConsumers].sort(([a], [b]) => a.localeCompare(b))) {
  const routeFile = await resolveApiRoute(route);
  if (!routeFile) {
    missingRoutes.push(route);
    endpointRows.push({
      route,
      file: 'MISSING',
      guards: 'UNKNOWN',
      consumers: [...consumers].sort(),
    });
    continue;
  }

  const routeSource = await readFile(routeFile, 'utf8');
  const guards = [
    routeSource.includes('requireAdmin') ? 'requireAdmin' : null,
    routeSource.includes('requireAuth') ? 'requireAuth' : null,
    routeSource.includes('getSessionFromRequest') ? 'session-check' : null,
    routeSource.includes('CRON_SECRET') || routeSource.includes('cron') ? 'cron-or-secret-check' : null,
  ].filter(Boolean);

  endpointRows.push({
    route,
    file: path.relative(repositoryRoot, routeFile),
    guards: guards.length ? guards.join(', ') : 'review',
    consumers: [...consumers].sort(),
  });
}

const report = {
  generatedAt: new Date().toISOString(),
  seedPageCount: seedPages.length,
  dependencyFileCount: dependencies.length,
  apiReferenceCount: endpointRows.length,
  missingRouteCount: missingRoutes.length,
  missingRoutes,
  endpoints: endpointRows,
  dependencyFiles: dependencies.map((file) => path.relative(repositoryRoot, file)),
};

const reportPath = path.join(repositoryRoot, 'kingdom-app', 'migration-audit.json');
await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

console.log(
  `Audited ${seedPages.length} Kingdom pages, ${dependencies.length} dependencies, `
  + `and ${endpointRows.length} API references.`
);
if (missingRoutes.length) {
  console.error(`Missing API route matches: ${missingRoutes.join(', ')}`);
  process.exitCode = 1;
}
