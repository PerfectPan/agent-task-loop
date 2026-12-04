import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const repoRoot = new URL('../..', import.meta.url).pathname;

// Every vite-plus release pins its own toolchain in its dependencies, so the catalog copies of
// those pins move only with a vite-plus upgrade; a stale pin breaks installs and peer checks.
const FOLLOWS_VITE_PLUS = ['vite', 'vitest'];

function readCatalog() {
  return JSON.parse(execFileSync('pnpm', ['config', 'get', 'catalog', '--json'], { cwd: repoRoot, encoding: 'utf8' }));
}

function toolchainMismatches(catalog, vitePlus) {
  return FOLLOWS_VITE_PLUS.flatMap((name) => {
    const required = vitePlus.dependencies?.[name] ?? '(none)';
    const actual = catalog[name] ?? '(missing)';
    return actual === required
      ? []
      : [
          `pnpm-workspace.yaml catalog entry ${name} is "${actual}", but the installed vite-plus ${vitePlus.version} ` +
            `depends on "${required}"; set the catalog entry to "${required}" and run pnpm install`,
        ];
  });
}

test('the catalog vite, vitest and vite-plus pins stay aligned with the installed vite-plus', () => {
  const catalog = readCatalog();
  const vitePlus = JSON.parse(readFileSync(createRequire(import.meta.url).resolve('vite-plus/package.json'), 'utf8'));

  assert.equal(
    vitePlus.version,
    catalog['vite-plus'],
    `Installed vite-plus ${vitePlus.version} does not match pnpm-workspace.yaml catalog vite-plus ` +
      `"${catalog['vite-plus']}"; run pnpm install`,
  );
  assert.deepEqual(toolchainMismatches(catalog, vitePlus), []);
});

test('the toolchain check reports catalog entries that drift from the installed vite-plus', () => {
  const mismatches = toolchainMismatches(
    { vite: 'npm:@voidzero-dev/vite-plus-core@8.3.7999', vitest: '5.0.0', 'vite-plus': '1.7.0' },
    {
      version: '1.7.0',
      dependencies: { vite: 'npm:@voidzero-dev/vite-plus-core@8.3.8000', vitest: '5.1.0' },
    },
  );

  assert.deepEqual(mismatches, [
    'pnpm-workspace.yaml catalog entry vite is "npm:@voidzero-dev/vite-plus-core@8.3.7999", but the installed ' +
      'vite-plus 1.7.0 depends on "npm:@voidzero-dev/vite-plus-core@8.3.8000"; set the catalog entry to ' +
      '"npm:@voidzero-dev/vite-plus-core@8.3.8000" and run pnpm install',
    'pnpm-workspace.yaml catalog entry vitest is "5.0.0", but the installed vite-plus 1.7.0 depends on "5.1.0"; ' +
      'set the catalog entry to "5.1.0" and run pnpm install',
  ]);
});
