import { mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(root, '../local_dont_share/exports');
await mkdir(output, { recursive: true });
const archive = resolve(output, 'OpenBot_Deck_0.3.1_Source.zip');
const files = ['README.md', 'README.es.md', 'LICENSE', 'CONTRIBUTING.md', 'CONTRIBUTING.es.md', 'SECURITY.md', 'SECURITY.es.md', 'CHANGELOG.md', 'CHANGELOG.es.md', '.gitignore', 'package.json', 'package-lock.json', 'src', 'scripts', 'setup', 'test', 'docs', '.github'];
// Recreate the archive: an old archive must never retain removed files.
const { rm } = await import('node:fs/promises');
await rm(archive, { force: true });
execFileSync('/usr/bin/zip', ['-X', '-q', '-r', archive, ...files, '-x', '*/__pycache__/*', '*.pyc', '*/.DS_Store'], { cwd: root });
console.log(archive);
