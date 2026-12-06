import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDiff } from "../lib/parse.js";
import { analyze, inferType, inferScope, detectBreaking } from "../lib/classify.js";

const DOCS = `diff --git a/README.md b/README.md
index 1..2 100644
--- a/README.md
+++ b/README.md
@@ -1 +1,2 @@
 # Project
+More docs.
`;

const NEW_FEATURE = `diff --git a/src/api/users.js b/src/api/users.js
new file mode 100644
--- /dev/null
+++ b/src/api/users.js
@@ -0,0 +1,3 @@
+export function listUsers() {
+  return [];
+}
`;

const SMALL_FIX = `diff --git a/src/app.js b/src/app.js
index 1..2 100644
--- a/src/app.js
+++ b/src/app.js
@@ -10,3 +10,3 @@
   if (user) {
-    return user.nam;
+    return user.name;
   }
`;

const TESTS_ONLY = `diff --git a/test/app.test.js b/test/app.test.js
index 1..2 100644
--- a/test/app.test.js
+++ b/test/app.test.js
@@ -1 +1,2 @@
 import x;
+assert(x);
`;

const CI_ONLY = `diff --git a/.github/workflows/test.yml b/.github/workflows/test.yml
index 1..2 100644
--- a/.github/workflows/test.yml
+++ b/.github/workflows/test.yml
@@ -1 +1,2 @@
 name: test
+on: [push]
`;

const RENAME = `diff --git a/src/old.js b/src/new.js
similarity index 100%
rename from src/old.js
rename to src/new.js
`;

test("docs-only change is classified as docs", () => {
  assert.equal(inferType(parseDiff(DOCS)).type, "docs");
});

test("a new source file with an export is a feature", () => {
  assert.equal(inferType(parseDiff(NEW_FEATURE)).type, "feat");
});

test("a small edit to existing code is a fix", () => {
  assert.equal(inferType(parseDiff(SMALL_FIX)).type, "fix");
});

test("test-only change is classified as test", () => {
  assert.equal(inferType(parseDiff(TESTS_ONLY)).type, "test");
});

test("CI-only change is classified as ci", () => {
  assert.equal(inferType(parseDiff(CI_ONLY)).type, "ci");
});

test("a pure rename is a refactor", () => {
  assert.equal(inferType(parseDiff(RENAME)).type, "refactor");
});

test("inferType returns ranked candidates with reasons", () => {
  const r = inferType(parseDiff(NEW_FEATURE));
  assert.equal(r.candidates[0].type, "feat");
  assert.ok(r.candidates[0].why.length > 0);
  assert.ok(r.candidates[0].score > 0);
});

test("scope is the folder under src", () => {
  assert.equal(inferScope(parseDiff(NEW_FEATURE)).scope, "api");
});

test("scope is a monorepo package name", () => {
  const diff = `diff --git a/packages/core/x.js b/packages/core/x.js
index 1..2 100644
--- a/packages/core/x.js
+++ b/packages/core/x.js
@@ -1 +1 @@
-a
+b
`;
  assert.equal(inferScope(parseDiff(diff)).scope, "core");
});

test("scope is null when changes span unrelated dirs", () => {
  const diff = `diff --git a/auth/x.js b/auth/x.js
index 1..2 100644
--- a/auth/x.js
+++ b/auth/x.js
@@ -1 +1 @@
-a
+b
diff --git a/billing/y.js b/billing/y.js
index 1..2 100644
--- a/billing/y.js
+++ b/billing/y.js
@@ -1 +1 @@
-c
+d
`;
  assert.equal(inferScope(parseDiff(diff)).scope, null);
});

test("detectBreaking flags a removed exported function", () => {
  const diff = `diff --git a/src/api.js b/src/api.js
index 1..2 100644
--- a/src/api.js
+++ b/src/api.js
@@ -1,4 +1,2 @@
-export function oldApi() {
-  return 1;
-}
+export function newApi() { return 2; }
`;
  const b = detectBreaking(parseDiff(diff));
  assert.equal(b.breaking, true);
  assert.match(b.reasons[0], /oldApi/);
});

test("detectBreaking flags a deleted source file", () => {
  const diff = `diff --git a/src/legacy.js b/src/legacy.js
deleted file mode 100644
--- a/src/legacy.js
+++ /dev/null
@@ -1,2 +0,0 @@
-const a = 1;
-const b = 2;
`;
  assert.equal(detectBreaking(parseDiff(diff)).breaking, true);
});

test("detectBreaking does NOT flag a non-breaking addition", () => {
  assert.equal(detectBreaking(parseDiff(NEW_FEATURE)).breaking, false);
});

test("analyze returns a complete report", () => {
  const r = analyze(parseDiff(NEW_FEATURE));
  assert.equal(r.type, "feat");
  assert.equal(r.scope, "api");
  assert.equal(r.breaking.breaking, false);
  assert.equal(r.stats.files, 1);
  assert.equal(r.stats.insertions, 3);
});

test("empty diff analyzes as chore with no crash", () => {
  const r = analyze([]);
  assert.equal(r.type, "chore");
  assert.equal(r.stats.files, 0);
});
