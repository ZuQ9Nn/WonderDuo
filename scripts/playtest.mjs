// Runs the phaser4-gamedev playtest harness against the dev server.
// Start `npm run dev` first (CLAUDE.md). Extra args are passed through,
// e.g. `npm run playtest -- --device iphone` or `npm run playtest -- --mode build`.
// Harness path: $PHASER_PLAYTEST, or the newest phaser4-gamedev plugin in ~/.claude.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function findHarness() {
  if (process.env.PHASER_PLAYTEST) return process.env.PHASER_PLAYTEST;
  const base = path.join(os.homedir(), '.claude/plugins/cache/phaser4-gamedev/phaser4-gamedev');
  const versions = fs.existsSync(base) ? fs.readdirSync(base) : [];
  versions.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  for (const v of versions.reverse()) {
    const p = path.join(base, v, 'skills/phaser-playtest/scripts/playtest.mjs');
    if (fs.existsSync(p)) return p;
  }
  return null;
}

const harness = findHarness();
if (!harness) {
  console.error('playtest harness not found. Install the phaser4-gamedev plugin or set PHASER_PLAYTEST.');
  process.exit(2);
}

const args = process.argv.slice(2);
const hasTarget = args.includes('--url') || args.includes('--mode');
const finalArgs = ['--project', '.', ...(hasTarget ? [] : ['--url', 'http://localhost:5173']), ...args];
const result = spawnSync(process.execPath, [harness, ...finalArgs], { stdio: 'inherit' });
process.exit(result.status ?? 2);
