# commitcraft

A Claude Code **skill** that turns your staged git diff into an accurate **Conventional Commit** message — and a matching pull-request description — grounded in what actually changed.

No more vague `update stuff` commits. commitcraft reads the diff, infers the commit **type** and **scope**, flags **breaking changes**, and hands Claude the facts so the message it writes is correct and consistent.

```
$ commitcraft
Changes: 1 file(s), +1 / -0

Suggested type:  feat   (1 new source file(s) added)
Suggested scope: auth

Files:
  added     src/auth/login.js  (+1/-0)

Subject template: feat(auth): <summary of the change>
```

## Install

```
/plugin marketplace add velutinous/commitcraft
/plugin install commitcraft@velutinous
```

Then just ask Claude to "write a commit message", or run `/commit`.

## How it works

The skill runs a tiny, zero-dependency helper that parses the diff and reports:

- **type** — `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore` — as **ranked candidates with reasons**, not a single guess. Claude sees the real diff and picks.
- **scope** — the shared directory of the change (a monorepo package, or the folder under `src`/`lib`).
- **breaking changes** — removed exported symbols, deleted source files, or explicit `BREAKING CHANGE` markers → a `!` and a footer.
- **stats** — files, insertions/deletions, and what was added, modified, renamed or deleted.

Claude combines those facts with the actual diff to write the message. The helper **never commits, pushes, or writes files** — it only reads.

## The `/commit` command

```
/commit            # draft a message from the staged diff
/commit --all      # include unstaged changes
```

## CLI

The helper is useful on its own:

```
commitcraft              # analyze staged changes
commitcraft --all        # include the working tree
commitcraft --range A..B # analyze a commit range (for a PR body)
commitcraft --json       # machine-readable output
```

## What it is not

It doesn't enforce a commit template or run as a commit hook, and it won't commit for you — it gives Claude accurate signals and leaves the writing and the commit to you. The inferred type is a heuristic; the final call is always made from the real diff.

## Development

```
node --test
```

Zero runtime dependencies. The diff parser and classifier (`lib/`) are pure and fully unit-tested (30 tests).

## License

MIT
