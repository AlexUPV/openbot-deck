import { execFileSync } from 'node:child_process';
import { mkdir, lstat, readlink, symlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
execFileSync('npm', ['run', 'build'], { stdio: 'inherit' });
execFileSync('npm', ['test'], { stdio: 'inherit' });
execFileSync('npm', ['run', 'validate'], { stdio: 'inherit' });
const plugin = resolve(root, '../local_dont_share/com.community.openbot-agents.sdPlugin');
const parent = join(homedir(), 'Library/Application Support/com.elgato.StreamDeck/Plugins');
const target = join(parent, 'com.community.openbot-agents.sdPlugin');
await mkdir(parent, { recursive: true });
let existing;
try { existing = await lstat(target); } catch (error) { if (error.code !== 'ENOENT') throw error; }
if (existing) {
  if (!existing.isSymbolicLink() || resolve(parent, await readlink(target)) !== plugin) {
    throw new Error('A different plugin installation already exists. Back it up and remove it manually first.');
  }
} else await symlink(plugin, target);
console.log('Plugin installed. Configure the pages with setup/configure.py while Stream Deck is closed, then open Stream Deck.');
