// Build a Conventional Commit header from parts.
//
//   header({ type, scope, breaking, description })
//     -> "feat(auth)!: add password reset"
//
// Enforces the shape so the subject line is always valid: lowercase type,
// optional (scope), optional ! for a breaking change, ": ", then the summary
// with no trailing period. The description itself is written by Claude.

const TYPES = new Set([
  "feat", "fix", "docs", "style", "refactor", "perf", "test", "build", "ci", "chore", "revert",
]);

export function header({ type, scope, breaking = false, description = "" }) {
  const t = String(type || "chore").toLowerCase().trim();
  const safeType = TYPES.has(t) ? t : "chore";
  const s = scope ? `(${String(scope).trim()})` : "";
  const bang = breaking ? "!" : "";
  let desc = String(description).trim().replace(/\.+$/, "");
  // Conventional Commits keep the description lowercase-initial by convention.
  if (desc) desc = desc[0].toLowerCase() + desc.slice(1);
  return `${safeType}${s}${bang}: ${desc}`.trimEnd();
}

// A commit subject should stay short. Returns { ok, length, limit }.
export function checkSubjectLength(subject, limit = 72) {
  return { ok: subject.length <= limit, length: subject.length, limit };
}

// Footer line for a breaking change body, per the Conventional Commits spec.
export function breakingFooter(reasons = []) {
  if (!reasons.length) return "";
  return `BREAKING CHANGE: ${reasons.join("; ")}`;
}

export { TYPES };
