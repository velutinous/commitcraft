import { test } from "node:test";
import assert from "node:assert/strict";
import { header, checkSubjectLength, breakingFooter } from "../lib/format.js";

test("builds a basic header", () => {
  assert.equal(header({ type: "feat", scope: "auth", description: "add login" }), "feat(auth): add login");
});

test("omits scope when none", () => {
  assert.equal(header({ type: "fix", description: "correct typo" }), "fix: correct typo");
});

test("adds ! for a breaking change", () => {
  assert.equal(
    header({ type: "feat", scope: "api", breaking: true, description: "drop v1 endpoints" }),
    "feat(api)!: drop v1 endpoints",
  );
});

test("lowercases an unknown type to chore", () => {
  assert.equal(header({ type: "WHATEVER", description: "stuff" }), "chore: stuff");
});

test("strips a trailing period and lowercases the first letter", () => {
  assert.equal(header({ type: "docs", description: "Update the README." }), "docs: update the README");
});

test("checkSubjectLength flags an over-limit subject", () => {
  const long = "feat: " + "x".repeat(80);
  const r = checkSubjectLength(long);
  assert.equal(r.ok, false);
  assert.ok(r.length > r.limit);
});

test("checkSubjectLength passes a short subject", () => {
  assert.equal(checkSubjectLength("fix: typo").ok, true);
});

test("breakingFooter joins reasons", () => {
  assert.equal(breakingFooter(["removed foo", "renamed bar"]), "BREAKING CHANGE: removed foo; renamed bar");
  assert.equal(breakingFooter([]), "");
});
