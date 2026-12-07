---
name: commitcraft
description: Use when writing a git commit message or a pull-request description. Turns the staged diff into an accurate Conventional Commit (type, scope, breaking-change flag) and a PR body grounded in what actually changed.
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/commitcraft.mjs" *)
---

# commitcraft

Write a **Conventional Commit** message (and, when asked, a PR description) that
reflects what the diff actually does — not a guess.

## Steps

1. **Gather the facts.** Run the helper over the staged changes:

   ```
   node "${CLAUDE_PLUGIN_ROOT}/scripts/commitcraft.mjs" --json
   ```

   It prints the inferred `type`, ranked `typeCandidates` with reasons, the
   `scope`, a `breaking` block (with reasons), per-file stats, and a subject
   template. If nothing is staged it says so — ask whether to `git add` first,
   or run with `--all` to include unstaged work.

2. **Read the actual diff** (`git diff --cached`) before deciding. The helper's
   `type` is a *signal*, not a verdict — you can see the code and the
   conversation, so correct it when the intent is clearer than the heuristic
   (e.g. a new file that is really a bug-fix scaffold, or an edit that adds a
   feature). Use the ranked candidates to choose.

3. **Write the subject line** as `type(scope): description`:
   - Pick the single `type` that best matches the change's intent:
     `feat` (new capability), `fix` (bug fix), `docs`, `style` (formatting only),
     `refactor` (no behaviour change), `perf`, `test`, `build`, `ci`, `chore`.
   - Include `scope` when the helper found one and it reads naturally; drop it
     when changes span the repo.
   - Keep it imperative and under ~72 characters, no trailing period.
   - If `breaking.breaking` is true, add `!` before the colon **and** a
     `BREAKING CHANGE:` footer explaining what broke and the migration.

4. **Add a body** only when the change needs explaining: *why*, not a restatement
   of the diff. Wrap at ~72 columns. Skip it for small, obvious changes.

5. **Show the message to the user and let them commit.** Do not run `git commit`
   yourself unless the user explicitly asks you to.

## Pull-request description

When the user wants a PR description, build it from the same facts plus the
commits on the branch:

- **Title:** the same Conventional Commit subject.
- **Summary:** 1–3 sentences on what changed and why.
- **Changes:** a short bullet list grouped by area (use the per-file stats).
- **Breaking changes / migration:** only if `breaking` is true.
- **Testing:** what you ran or what the reviewer should run.

Keep it honest and proportional — don't pad a one-line fix into a long template.

## Notes

- The helper reads only the diff; it never commits, pushes, or writes files.
- `--all` includes unstaged changes; `--range A..B` analyzes a commit range
  (useful for a PR body spanning several commits).
