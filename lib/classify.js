// Classify a parsed diff into Conventional Commit signals.
//
// Everything here produces *signals and candidates*, never a dressed-up
// certainty. inferType returns ranked candidates with reasons so Claude — which
// also sees the real diff and the conversation — makes the final call.
//
//   analyze(files) -> { type, typeCandidates, scope, breaking, stats }

const DOC_RE = /(^|\/)(docs?|README|CHANGELOG|LICENSE)/i;
const DOC_EXT = /\.(md|mdx|markdown|rst|txt|adoc)$/i;
const TEST_RE = /(^|\/)(tests?|__tests__|spec)\//i;
const TEST_FILE = /\.(test|spec)\.[a-z0-9]+$/i;
const CI_RE = /(^|\/)\.(github\/workflows|gitlab-ci|circleci)|(^|\/)\.(travis|gitlab-ci)\.ya?ml$/i;
const BUILD_FILE =
  /(^|\/)(package\.json|package-lock\.json|yarn\.lock|pnpm-lock\.yaml|tsconfig.*\.json|Dockerfile|docker-compose\.ya?ml|Makefile|\.eslintrc.*|\.prettierrc.*|Cargo\.toml|go\.mod|pyproject\.toml|requirements.*\.txt|\.gitignore)$/i;
const STYLE_EXT = /\.(css|scss|less|sass)$/i;

// Lines that declare a public/exported symbol (several languages).
const EXPORT_DECL =
  /^\s*(export\s+(default\s+)?)?(async\s+)?(function|class|const\s+\w+\s*=\s*(async\s*)?\(|interface|type\s+\w+\s*=|enum|public\s+|def\s+|func\s+|fn\s+|pub\s+fn\s+)/;
const NAMED_EXPORT = /^\s*(export\s+(function|class|const|interface|type|enum|default)|module\.exports|def\s+\w+|func\s+[A-Z]\w*|pub\s+fn\s+\w+)/;

const isDoc = (p) => DOC_RE.test(p) || DOC_EXT.test(p);
const isTest = (p) => TEST_RE.test(p) || TEST_FILE.test(p);
const isCi = (p) => CI_RE.test(p);
const isBuild = (p) => BUILD_FILE.test(p);
const isStyle = (p) => STYLE_EXT.test(p);

function all(files, pred) {
  return files.length > 0 && files.every((f) => pred(f.path));
}

export function inferType(files) {
  const candidates = [];
  const add = (type, score, why) => candidates.push({ type, score, why });

  if (files.length === 0) return { type: "chore", candidates: [{ type: "chore", score: 1, why: "no files changed" }] };

  // Whole-change category checks (high confidence when they apply to all files).
  if (all(files, isDoc)) add("docs", 0.95, "only documentation files changed");
  if (all(files, isTest)) add("test", 0.95, "only test files changed");
  if (all(files, isCi)) add("ci", 0.9, "only CI config changed");
  if (all(files, (p) => isBuild(p))) add("build", 0.85, "only build/dependency files changed");
  if (all(files, isStyle)) add("style", 0.8, "only stylesheet files changed");

  // Source-level signals.
  const added = files.filter((f) => f.status === "added" && !isDoc(f.path) && !isTest(f.path));
  const renamed = files.filter((f) => f.status === "renamed");
  let newExports = 0;
  let removedExports = 0;
  for (const f of files) {
    for (const l of f.added) if (NAMED_EXPORT.test(l) || EXPORT_DECL.test(l)) newExports++;
    for (const l of f.removed) if (NAMED_EXPORT.test(l)) removedExports++;
  }

  if (added.length > 0) add("feat", 0.7, `${added.length} new source file(s) added`);
  if (newExports > removedExports && newExports > 0) {
    add("feat", 0.6, `${newExports} new declaration(s) added`);
  }

  const totalIns = files.reduce((n, f) => n + f.insertions, 0);
  const totalDel = files.reduce((n, f) => n + f.deletions, 0);
  const smallEdit = added.length === 0 && newExports === 0 && totalIns <= 40;
  if (smallEdit && totalDel > 0) add("fix", 0.5, "a small edit to existing code, no new API");

  if (renamed.length === files.length && files.length > 0) {
    add("refactor", 0.7, "files renamed/moved without new API");
  } else if (added.length === 0 && newExports === 0 && totalIns > 40) {
    add("refactor", 0.4, "substantial changes to existing code, no new API");
  }

  // Fallback.
  if (candidates.length === 0) add("chore", 0.3, "mixed changes with no strong signal");

  // Dedup by type keeping the highest score, then sort.
  const best = new Map();
  for (const c of candidates) {
    const prev = best.get(c.type);
    if (!prev || c.score > prev.score) best.set(c.type, c);
  }
  const ranked = [...best.values()].sort((a, b) => b.score - a.score);
  return { type: ranked[0].type, candidates: ranked };
}

// The scope is the directory shared by all changed files, meaningful-first:
// a monorepo package name, else the folder under src/lib/app, else the top dir.
export function inferScope(files) {
  if (files.length === 0) return { scope: null, why: "no files" };
  const paths = files.map((f) => f.path).filter(Boolean);

  // Monorepo: packages/<x>/... or apps/<x>/...
  const pkgNames = new Set();
  for (const p of paths) {
    const m = p.match(/^(?:packages|apps|services)\/([^/]+)\//);
    if (m) pkgNames.add(m[1]);
  }
  if (pkgNames.size === 1) return { scope: [...pkgNames][0], why: "shared monorepo package" };

  // Common leading directory segments.
  const segs = paths.map((p) => p.split("/").slice(0, -1)); // drop filename
  let common = segs[0] || [];
  for (const s of segs.slice(1)) {
    let i = 0;
    while (i < common.length && i < s.length && common[i] === s[i]) i++;
    common = common.slice(0, i);
  }
  // Skip generic top folders to reach a meaningful name.
  const GENERIC = new Set(["src", "lib", "app", "source", "packages", "apps"]);
  let scope = null;
  for (const seg of common) {
    if (!GENERIC.has(seg.toLowerCase())) {
      scope = seg;
      break;
    }
  }
  if (!scope && common.length) scope = common[common.length - 1];
  if (scope) return { scope, why: "common directory of all changed files" };
  return { scope: null, why: "changes span unrelated directories" };
}

export function detectBreaking(files) {
  const reasons = [];
  for (const f of files) {
    // Removed public declarations that weren't re-added.
    const addedText = f.added.join("\n");
    for (const l of f.removed) {
      const m = l.match(/^\s*(?:export\s+)?(?:default\s+)?(function|class|const|interface|type|enum)\s+([A-Za-z_$][\w$]*)/);
      if (m && m[1] !== "const") {
        const name = m[2];
        const stillThere = new RegExp(`\\b(function|class|interface|type|enum)\\s+${name}\\b`).test(addedText);
        if (!stillThere) reasons.push(`removed exported ${m[1]} \`${name}\` in ${f.path}`);
      }
    }
    if (f.status === "deleted" && !isDoc(f.path) && !isTest(f.path)) {
      reasons.push(`deleted ${f.path}`);
    }
    // Explicit markers in the diff content.
    for (const l of f.added) {
      if (/BREAKING[ -]?CHANGE/i.test(l)) reasons.push(`"BREAKING CHANGE" noted in ${f.path}`);
    }
  }
  // Dedup.
  const uniq = [...new Set(reasons)];
  return { breaking: uniq.length > 0, reasons: uniq };
}

export function summarize(files) {
  const insertions = files.reduce((n, f) => n + f.insertions, 0);
  const deletions = files.reduce((n, f) => n + f.deletions, 0);
  return {
    files: files.length,
    insertions,
    deletions,
    added: files.filter((f) => f.status === "added").map((f) => f.path),
    deleted: files.filter((f) => f.status === "deleted").map((f) => f.path),
    renamed: files.filter((f) => f.status === "renamed").map((f) => ({ from: f.oldPath, to: f.path })),
    modified: files.filter((f) => f.status === "modified").map((f) => f.path),
  };
}

export function analyze(files) {
  const { type, candidates } = inferType(files);
  const { scope } = inferScope(files);
  const breaking = detectBreaking(files);
  const stats = summarize(files);
  return { type, typeCandidates: candidates, scope, breaking, stats };
}
