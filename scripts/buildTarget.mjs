import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
const packager = path.join(__dirname, 'packageRelease.mjs');

const arg = (process.argv[2] || 'standalone').toLowerCase().trim();

function buildSingle(target, shouldPackage) {
  console.log(`\n=== BUILDING TARGET: ${target.toUpperCase()} ===`);
  execFileSync(process.execPath, [viteBin, 'build'], {
    cwd: rootDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      VITE_TARGET: target,
    },
  });

  if (shouldPackage) {
    execFileSync(process.execPath, [packager, target], {
      cwd: rootDir,
      stdio: 'inherit',
    });
  }
}

if (arg === 'all') {
  buildSingle('itch', true);
  buildSingle('crazygames', true);
  buildSingle('poki', true);
  // Always restore standalone dist/ for GitHub Pages
  buildSingle('standalone', false);
} else if (['itch', 'crazygames', 'poki'].includes(arg)) {
  buildSingle(arg, true);
} else if (arg === 'standalone') {
  buildSingle('standalone', false);
} else {
  console.error(
    'Usage: node scripts/buildTarget.mjs <standalone|itch|crazygames|poki|all>'
  );
  process.exit(1);
}
