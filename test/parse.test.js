import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDiff } from "../lib/parse.js";

test("parses an added file with insertions", () => {
  const diff = `diff --git a/src/auth/login.js b/src/auth/login.js
new file mode 100644
index 0000000..abc1234
--- /dev/null
+++ b/src/auth/login.js
@@ -0,0 +1,3 @@
+export function login(user) {
+  return true;
+}
`;
  const [f] = parseDiff(diff);
  assert.equal(f.path, "src/auth/login.js");
  assert.equal(f.status, "added");
  assert.equal(f.insertions, 3);
  assert.equal(f.deletions, 0);
  assert.equal(f.added[0], "export function login(user) {");
});

test("parses a modified file with both + and -", () => {
  const diff = `diff --git a/app.js b/app.js
index 111..222 100644
--- a/app.js
+++ b/app.js
@@ -1,3 +1,3 @@
 const x = 1;
-const y = 2;
+const y = 3;
 const z = 4;
`;
  const [f] = parseDiff(diff);
  assert.equal(f.status, "modified");
  assert.equal(f.insertions, 1);
  assert.equal(f.deletions, 1);
});

test("parses a deleted file", () => {
  const diff = `diff --git a/old.js b/old.js
deleted file mode 100644
index 333..000
--- a/old.js
+++ /dev/null
@@ -1,2 +0,0 @@
-const a = 1;
-const b = 2;
`;
  const [f] = parseDiff(diff);
  assert.equal(f.status, "deleted");
  assert.equal(f.path, "old.js");
  assert.equal(f.deletions, 2);
});

test("parses a rename", () => {
  const diff = `diff --git a/src/a.js b/src/b.js
similarity index 100%
rename from src/a.js
rename to src/b.js
`;
  const [f] = parseDiff(diff);
  assert.equal(f.status, "renamed");
  assert.equal(f.oldPath, "src/a.js");
  assert.equal(f.path, "src/b.js");
});

test("marks a binary file", () => {
  const diff = `diff --git a/logo.png b/logo.png
index 000..111 100644
Binary files a/logo.png and b/logo.png differ
`;
  const [f] = parseDiff(diff);
  assert.equal(f.binary, true);
  assert.equal(f.path, "logo.png");
});

test("parses multiple files", () => {
  const diff = `diff --git a/a.js b/a.js
index 1..2 100644
--- a/a.js
+++ b/a.js
@@ -1 +1 @@
-x
+y
diff --git a/b.md b/b.md
index 3..4 100644
--- a/b.md
+++ b/b.md
@@ -1 +1,2 @@
 hi
+there
`;
  const files = parseDiff(diff);
  assert.equal(files.length, 2);
  assert.equal(files[0].path, "a.js");
  assert.equal(files[1].path, "b.md");
});

test("empty or non-string input yields no files", () => {
  assert.deepEqual(parseDiff(""), []);
  assert.deepEqual(parseDiff(null), []);
  assert.deepEqual(parseDiff(undefined), []);
});
