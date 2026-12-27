import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const workDir = mkdtempSync(join(tmpdir(), 'neon-entropy-smoke-'));
const outFile = join(workDir, 'smokeTest.mjs');

try {
  await build({
    entryPoints: ['scripts/smokeTest.ts'],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    outfile: outFile,
  });

  execFileSync(process.execPath, [outFile], { stdio: 'inherit' });
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
