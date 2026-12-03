import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const packageDir = path.dirname(require.resolve('country-flag-icons/package.json'));
const sourceDir = path.join(packageDir, '3x2');
const targetDir = path.join(import.meta.dirname, '..', 'public', 'flags');

if (!existsSync(sourceDir)) {
  console.error(`Flag source not found: ${sourceDir}`);
  process.exit(1);
}

mkdirSync(targetDir, { recursive: true });

let copied = 0;
for (const file of readdirSync(sourceDir)) {
  if (file.endsWith('.svg')) {
    cpSync(path.join(sourceDir, file), path.join(targetDir, file));
    copied += 1;
  }
}

console.log(`Copied ${copied} flag SVGs to public/flags`);
