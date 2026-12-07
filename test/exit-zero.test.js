import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "scripts", "commitcraft.mjs");
// GIT_CEILING_DIRECTORIES keeps git from finding a repository above the temp folder.
const run = (args, cwd) =>
  spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", cwd, env: { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(cwd) } });

test("outside a git repository it exits 1 with the reason on stderr", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "commitcraft-exit-"));
  const r = run([], dir);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /commitcraft: /);
});

test("--exit-zero gives the same reason on stdout and exits 0, for the slash command", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "commitcraft-exit-"));
  const r = run(["--exit-zero"], dir);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /commitcraft: /);
});
