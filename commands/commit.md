---
description: Draft a Conventional Commit message from the staged diff (does not commit)
argument-hint: "[--all]"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/commitcraft.mjs" *)
---

Analyze the staged changes and draft a Conventional Commit message.

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/commitcraft.mjs" --exit-zero $ARGUMENTS`

Using the signals above **and** the actual diff (`git diff --cached`), write a
Conventional Commit message as `type(scope): description` — correcting the
inferred type when the intent is clearer than the heuristic. Add a body only if
the change needs a *why*, and a `BREAKING CHANGE:` footer if it breaks an API.
Show the message to the user; do not run `git commit` unless they ask.
