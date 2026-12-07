#!/usr/bin/env node
// commitcraft — inspect the staged diff and report Conventional Commit signals.
//
//   commitcraft            analyze staged changes (git diff --cached)
//   commitcraft --all      analyze staged + unstaged (working tree)
//   commitcraft --range A..B   analyze a commit range
//   commitcraft --json     machine-readable output (what the skill reads)
//   commitcraft --help
//
// It does NOT write a commit. It gathers facts (files, +/-, inferred type,
// scope, breaking-change signals) so Claude can write an accurate message.

import { spawnSync } from "node:child_process";
import { parseDiff } from "../lib/parse.js";
import { analyze } from "../lib/classify.js";
import { header } from "../lib/format.js";

// --exit-zero: print the same report but always exit 0. The slash command
// passes it, because Claude Code throws away the output of a command that
// exits non-zero, and a report of problems is exactly what Claude should see.
const EXIT_ZERO = process.argv.includes("--exit-zero");
if (EXIT_ZERO) {
  process.argv = process.argv.filter((arg) => arg !== "--exit-zero");
  // Keep the whole report, error messages included, on stdout.
  process.stderr.write = process.stdout.write.bind(process.stdout);
}
const exit = (code) => process.exit(EXIT_ZERO ? 0 : code);

function git(args) {
  const res = spawnSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (res.status !== 0) {
    const msg = (res.stderr || res.stdout || "git failed").trim();
    throw new Error(msg);
  }
  return res.stdout;
}

function usage() {
  process.stdout.write(
    [
      "commitcraft — Conventional Commit signals from your diff",
      "",
      "Usage:",
      "  commitcraft [--all] [--range A..B] [--json]",
      "",
      "  (default)    analyze staged changes (git diff --cached)",
      "  --all        include unstaged working-tree changes",
      "  --range A..B analyze the diff of a commit range",
      "  --json       machine-readable output",
      "  --exit-zero  report problems but always exit 0",
      "",
    ].join("\n"),
  );
}

function getDiff(argv) {
  const rangeIdx = argv.indexOf("--range");
  if (rangeIdx !== -1 && argv[rangeIdx + 1]) {
    return git(["diff", "--no-color", "-M", argv[rangeIdx + 1]]);
  }
  if (argv.includes("--all")) {
    return git(["diff", "--no-color", "-M", "HEAD"]);
  }
  return git(["diff", "--no-color", "-M", "--cached"]);
}

const argv = process.argv.slice(2);
if (argv.includes("-h") || argv.includes("--help")) {
  usage();
  exit(0);
}

let diffText;
try {
  diffText = getDiff(argv);
} catch (e) {
  process.stderr.write(`commitcraft: ${e.message}\n`);
  exit(1);
}

const files = parseDiff(diffText);
const report = analyze(files);
const suggestedSubject = header({
  type: report.type,
  scope: report.scope,
  breaking: report.breaking.breaking,
  description: "<summary of the change>",
});

if (files.length === 0) {
  process.stdout.write(
    argv.includes("--json")
      ? JSON.stringify({ files: [], note: "No changes found. Stage files with `git add` first." }, null, 2) + "\n"
      : "No changes found. Stage files with `git add`, or pass --all.\n",
  );
  exit(0);
}

if (argv.includes("--json")) {
  process.stdout.write(
    JSON.stringify(
      {
        suggestedType: report.type,
        typeCandidates: report.typeCandidates,
        scope: report.scope,
        breaking: report.breaking,
        stats: report.stats,
        suggestedSubjectTemplate: suggestedSubject,
        files: files.map((f) => ({
          path: f.path,
          status: f.status,
          insertions: f.insertions,
          deletions: f.deletions,
        })),
      },
      null,
      2,
    ) + "\n",
  );
  exit(0);
}

// Human preview.
const s = report.stats;
const out = [];
out.push(`Changes: ${s.files} file(s), +${s.insertions} / -${s.deletions}`);
out.push("");
out.push(`Suggested type:  ${report.type}   (${report.typeCandidates[0].why})`);
if (report.typeCandidates.length > 1) {
  out.push(`Alternatives:    ${report.typeCandidates.slice(1).map((c) => c.type).join(", ")}`);
}
out.push(`Suggested scope: ${report.scope || "(none)"}`);
if (report.breaking.breaking) {
  out.push(`Breaking:        YES`);
  for (const r of report.breaking.reasons) out.push(`  - ${r}`);
}
out.push("");
out.push("Files:");
for (const f of files) {
  out.push(`  ${f.status.padEnd(9)} ${f.path}  (+${f.insertions}/-${f.deletions})`);
}
out.push("");
out.push(`Subject template: ${suggestedSubject}`);
process.stdout.write(out.join("\n") + "\n");
