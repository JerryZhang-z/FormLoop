import { execFileSync } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('../', import.meta.url);
const files = ['server.mjs', 'worker.mjs'];
for (const directory of ['lib', 'public', 'scripts', 'tests', 'pages-entry/public', 'demo']) {
  for (const name of await readdir(new URL(directory, root), { recursive: true })) {
    if (/\.m?js$/.test(name)) files.push(join(directory, name));
  }
}

for (const file of files) {
  execFileSync(process.execPath, ['--check', file], { cwd: root, stdio: 'inherit' });
}
console.log(`Checked ${files.length} JavaScript files.`);
