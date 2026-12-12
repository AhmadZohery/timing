#!/usr/bin/env node
/**
 * Lint warning ratchet gate for Midmar LifeOS.
 * Runs `npx oxlint --format json` and fails if errors > 0 or warnings exceed
 * `.lint-baseline.json` (`maxWarnings`).
 *
 * Baseline policy: the `maxWarnings` baseline must only go down, never up.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const baselinePath = path.resolve(ROOT_DIR, '.lint-baseline.json');

if (!fs.existsSync(baselinePath)) {
  console.error(`Lint ratchet failed: missing baseline file at ${baselinePath}`);
  process.exit(1);
}

let baseline;
try {
  baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
} catch (err) {
  console.error(`Lint ratchet failed: could not parse .lint-baseline.json (${err instanceof Error ? err.message : String(err)})`);
  process.exit(1);
}

const maxWarnings = baseline?.maxWarnings;
if (typeof maxWarnings !== 'number' || !Number.isInteger(maxWarnings) || maxWarnings < 0) {
  console.error('Lint ratchet failed: .lint-baseline.json must contain a non-negative integer "maxWarnings".');
  process.exit(1);
}

const result = spawnSync('npx --no-install oxlint --format json', {
  cwd: ROOT_DIR,
  encoding: 'utf8',
  shell: true,
  maxBuffer: 50 * 1024 * 1024,
});

if (result.error) {
  console.error(`Lint ratchet failed to execute oxlint: ${result.error.message}`);
  process.exit(1);
}

const stdout = result.stdout || '';
const stderr = result.stderr || '';

let warningCount = null;
let errorCount = 0;

try {
  const parsed = JSON.parse(stdout);
  if (Array.isArray(parsed?.diagnostics)) {
    warningCount = 0;
    for (const diagnostic of parsed.diagnostics) {
      if (diagnostic?.severity === 'error') {
        errorCount += 1;
      } else if (diagnostic?.severity === 'warning') {
        warningCount += 1;
      }
    }
  }
} catch {
  // Fallback: parse summary text ("Found N warnings and M errors") if JSON output is unavailable
  const combined = `${stdout}\n${stderr}`;
  const warnMatch = combined.match(/Found\s+(\d+)\s+warning/i);
  const errMatch = combined.match(/(\d+)\s+error/i);
  if (warnMatch) {
    warningCount = Number(warnMatch[1]);
  }
  if (errMatch) {
    errorCount = Number(errMatch[1]);
  }
}

if (warningCount === null) {
  console.error('Lint ratchet failed: unable to parse warning count from oxlint output.');
  if (stdout) console.error(stdout);
  if (stderr) console.error(stderr);
  process.exit(1);
}

if (errorCount > 0 || result.status !== 0) {
  console.error(
    `Lint ratchet failed: oxlint exited with status ${result.status} (${errorCount} errors, ${warningCount} warnings).`
  );
  if (stderr.trim()) console.error(stderr.trim());
  process.exit(1);
}

// Baseline must only go down: fail whenever current warnings exceed maxWarnings.
if (warningCount > maxWarnings) {
  console.error(
    `Lint ratchet failed: found ${warningCount} warnings, exceeding baseline maxWarnings (${maxWarnings}). ` +
      'Fix the newly introduced warnings instead of raising .lint-baseline.json.'
  );
  process.exit(1);
}

if (warningCount < maxWarnings) {
  console.log(
    `Lint ratchet passed: 0 errors, ${warningCount} warnings (below baseline ${maxWarnings} — consider lowering .lint-baseline.json to ${warningCount}).`
  );
} else {
  console.log(
    `Lint ratchet passed: 0 errors, ${warningCount} warnings (baseline max: ${maxWarnings}).`
  );
}
