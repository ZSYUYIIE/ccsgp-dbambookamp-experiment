// Lock for add-banana-papaya-heads (task 3.3). lab/bp2/locked.json holds the
// SHA-256 of config/crop-promotion.json and of each candidate head, plus appended
// records (`confirmation`) for files fixed later but before any confirmation photo
// is scored (the label review, the bootstrap blocks). The confirmation script
// (task 5.1, eval/bp2-confirm.mjs) must call verifyLocked() before reading any
// confirmation photo; it throws if any hash differs.
//   node eval/bp2-lock.mjs --write                  write lab/bp2/locked.json (refuses if it exists)
//   node eval/bp2-lock.mjs --lock-confirm <file>    append a confirmation record for <file> (refuses if already locked)
//   node eval/bp2-lock.mjs --check                  verify the lock, and show that a one-byte change to a candidate
//                                                   or to a confirmation file is refused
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

/** Throws unless the config, every candidate and every confirmation file under `root` match lab/bp2/locked.json. Returns the lock. */
export function verifyLocked(root = '.', {require = []} = {}) {
  const lock = JSON.parse(fs.readFileSync(path.join(root, lockFile)));
  const confirmation = Object.fromEntries((lock.confirmation ?? []).map(c => [c.file, c.sha256]));
  const want = {[configFile]: lock.config, ...lock.candidates, ...confirmation};
  assert.deepEqual(Object.keys(lock.candidates).sort(), [...candidateFiles].sort(), 'locked.json does not list the four candidates');
  const missing = require.filter(f => !(f in confirmation));
  if (missing.length) throw new Error('Not locked, refusing to run: ' + missing.join(', '));
  const bad = Object.entries(want).filter(([file, sha]) => !fs.existsSync(path.join(root, file)) || hashFile(file, root) !== sha).map(([file]) => file);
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

const at = process.argv.indexOf('--lock-confirm');
if (at > 0) {
  const file = process.argv[at + 1];
  assert(file && fs.existsSync(file), 'usage: --lock-confirm <file>');
  verifyLocked();
  const lock = JSON.parse(fs.readFileSync(lockFile));
  lock.confirmation ??= [];
  if (lock.confirmation.some(c => c.file === file)) throw new Error(file + ' is already locked');
  lock.confirmation.push({file, sha256: hashFile(file), lockedAt: new Date().toISOString(), note: 'fixed before any confirmation photo was scored'});
  fs.writeFileSync(lockFile, JSON.stringify(lock, null, 2) + '\n');
  console.log('locked', file, lock.confirmation.at(-1).sha256);
}

// Copy the locked files, change one byte of `target` in the copy, and return the refusal message (or null).
export function refusalAfterOneByteChange(target, root = '.') {
  const lock = JSON.parse(fs.readFileSync(path.join(root, lockFile)));
  const files = [lockFile, configFile, ...candidateFiles, ...(lock.confirmation ?? []).map(c => c.file)];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bp2-lock-'));
  try {
    for (const f of files) { fs.mkdirSync(path.join(tmp, path.dirname(f)), {recursive: true}); fs.copyFileSync(path.join(root, f), path.join(tmp, f)); }
    verifyLocked(tmp);
    const file = path.join(tmp, target), buf = fs.readFileSync(file);
    let k = buf.indexOf('.', 100) + 1; // a digit after a decimal point, else the first digit after byte 100
    if (k <= 0 || buf[k] < 0x30 || buf[k] > 0x39) k = buf.findIndex((b, i) => i > 100 && b >= 0x30 && b <= 0x39);
    const before = String.fromCharCode(buf[k]);
    buf[k] = buf[k] === 0x39 ? 0x38 : buf[k] + 1;
    fs.writeFileSync(file, buf);
    try { verifyLocked(tmp); } catch (e) { return {byte: k, before, after: String.fromCharCode(buf[k]), message: e.message}; }
    return null;
  } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
}

if (process.argv.includes('--check')) {
  const lock = verifyLocked();
  console.log('lock holds: config', lock.config, '+', candidateFiles.length, 'candidates +', (lock.confirmation ?? []).length, 'confirmation files');
  for (const target of [candidateFiles[0], ...(lock.confirmation ?? []).map(c => c.file)]) {
    const r = refusalAfterOneByteChange(target);
    assert(r, 'a one-byte change to ' + target + ' was not refused');
    console.log('changed byte', r.byte, 'of', target, "('" + r.before + "' -> '" + r.after + "') in a copy: " + r.message);
  }
}
