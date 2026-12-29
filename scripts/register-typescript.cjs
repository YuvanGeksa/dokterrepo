/* Lightweight CommonJS TypeScript loader for the built-in Node test runner.
 * Uses the project's pinned TypeScript compiler; no network-time npx download.
 */
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const projectRoot = path.resolve(__dirname, '..');
const originalResolveFilename = Module._resolveFilename;

Module._resolveFilename = function resolveProjectModules(request, parent, isMain, options) {
  let target = request;
  if (target.startsWith('@/')) target = path.join(projectRoot, target.slice(2));

  if (target.startsWith('.') || path.isAbsolute(target)) {
    const base = path.isAbsolute(target) ? target : path.resolve(path.dirname(parent?.filename ?? projectRoot), target);
    const candidates = path.extname(base)
      ? [base]
      : [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, path.join(base, 'index.ts'), path.join(base, 'index.tsx'), path.join(base, 'index.js')];
    for (const candidate of candidates) {
      try {
        if (fs.statSync(candidate).isFile()) return candidate;
      } catch {
        // Try the next supported extension/index candidate.
      }
    }
  }

  return originalResolveFilename.call(this, target, parent, isMain, options);
};

function compileTypeScript(module, filename) {
  const source = fs.readFileSync(filename, 'utf8');
  const result = ts.transpileModule(source, {
    fileName: filename,
    reportDiagnostics: true,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
      allowSyntheticDefaultImports: true,
      resolveJsonModule: true,
    },
  });
  const errors = (result.diagnostics ?? []).filter((item) => item.category === ts.DiagnosticCategory.Error);
  if (errors.length) {
    const details = errors.map((item) => ts.flattenDiagnosticMessageText(item.messageText, '\n')).join('\n');
    throw new Error(`TypeScript transpilation failed for ${filename}:\n${details}`);
  }
  module._compile(result.outputText, filename);
}

require.extensions['.ts'] = compileTypeScript;
require.extensions['.tsx'] = compileTypeScript;
