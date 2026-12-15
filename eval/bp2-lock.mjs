// Lock for add-banana-papaya-heads (task 3.3). lab/bp2/locked.json holds the
// SHA-256 of config/crop-promotion.json and of each candidate head. The
// confirmation script (task 5.1, eval/bp2-confirm.mjs) must call verifyLocked()
// before reading any confirmation photo; it throws if any hash differs.
//   node eval/bp2-lock.mjs --write   write lab/bp2/locked.json (refuses if it exists)
//   node eval/bp2-lock.mjs --check   verify the lock, and show that a one-byte change to a candidate is refused
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

export const lockFile = 'lab/bp2/locked.json';
export const configFile = 'config/crop-promotion.json';
export const candidateFiles = ['v2', 'sig'].flatMap(m => ['banana', 'papaya'].map(c => 'lab/bp2/candidates/' + m + '-' + c + '.json'));
// Line endings are normalised so a Windows checkout gives the same hash (as in eval/bp2-diagnostic.mjs).
export const hashFile = (file, root = '.') => createHash('sha256').update(fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n')).digest('hex');

/** Throws unless the config and every candidate under `root` match lab/bp2/locked.json. Returns the lock. */
export function verifyLocked(root = '.') {
  const lock = JSON.parse(fs.readFileSync(path.join(root, lockFile)));
  const want = {[configFile]: lock.config, ...lock.candidates};
  assert.deepEqual(Object.keys(lock.candidates).sort(), [...candidateFiles].sort(), 'locked.json does not list the four candidates');
  const bad = Object.entries(want).filter(([file, sha]) => hashFile(file, root) !== sha).map(([file]) => file);
  if (bad.length) throw new Error('Locked hash mismatch, refusing to run: ' + bad.join(', '));
  return lock;
}

if (process.argv.includes('--write')) {
  if (fs.existsSync(lockFile)) throw new Error(lockFile + ' exists; candidates are already locked');
  const lock = {
    _readme: 'SHA-256 (line endings normalised to LF) of the promotion rules and the four candidate heads, written before any confirmation photo was chosen or scored. eval/bp2-lock.mjs verifyLocked() refuses to run if any differ.',
    lockedAt: new Date().toISOString(),
    config: hashFile(configFile),
    candidates: Object.fromEntries(candidateFiles.map(f => [f, hashFile(f)])),
  };
  fs.writeFileSync(lockFile, JSON.stringify(lock, null, 2) + '\n');
  console.log('wrote', lockFile, JSON.stringify(lock, null, 2));
}

if (process.argv.includes('--check')) {
  const lock = verifyLocked();
  console.log('lock holds: config', lock.config, '+', candidateFiles.length, 'candidates');
  // Copy the locked files, change one byte of one candidate, and expect a refusal.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bp2-lock-'));
  for (const f of [lockFile, configFile, ...candidateFiles]) { fs.mkdirSync(path.join(tmp, path.dirname(f)), {recursive: true}); fs.copyFileSync(f, path.join(tmp, f)); }
  verifyLocked(tmp);
  const target = path.join(tmp, candidateFiles[0]), buf = fs.readFileSync(target);
  const at = buf.indexOf('.', 100) + 1; // a digit after a decimal point
  const before = String.fromCharCode(buf[at]);
  buf[at] = buf[at] === 0x39 ? 0x38 : buf[at] + 1;
  fs.writeFileSync(target, buf);
  let refused = null;
  try { verifyLocked(tmp); } catch (e) { refused = e.message; }
  fs.rmSync(tmp, {recursive: true, force: true});
  assert(refused, 'a one-byte change was not refused');
  console.log('changed byte', at, 'of', candidateFiles[0], "('" + before + "' -> '" + String.fromCharCode(buf[at]) + "') in a copy: " + refused);
}
