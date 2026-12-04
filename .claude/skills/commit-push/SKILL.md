---
name: commit-push
description: Commit and push changes in the Silmarilion Indeks repo. Use whenever the user asks to commit, push, save work to git, or ship changes. Splits database (db/*.json) changes from code changes into separate commits and writes CHANGELOG.md / CHANGELOG_DB.md entries for each.
---

# Commit & Push

Every commit belongs to exactly one group. Never mix groups in one commit.

| Group | Files | Changelog |
| --- | --- | --- |
| **Dictionary (DB)** | `db/**` | `CHANGELOG_DB.md` |
| **Code** | everything else | `CHANGELOG.md` (only for app files, see below) |

**App files** are `*.html`, `*.css`, `*.js`, `manifest.json` and `assets/**`, excluding `tools/`, `.githooks/`, `.claude/` and `.github/`. Docs-only, tooling-only or plans-only commits need no changelog entry.

The `.githooks/pre-commit` hook enforces these rules. If it rejects a commit, fix the split or the changelog. Never use `--no-verify` unless the user asks for it.

## Steps

1. **Inspect.** Run `git status` and `git diff` (staged and unstaged). Read the actual diff, not just file names.
2. **Check the hook is active.** Run `git config core.hooksPath`. If it is not `.githooks`, run `git config core.hooksPath .githooks`.
3. **Plan the commits.** Sort changed files into the DB and Code groups. If both groups have changes, make two commits. Commit the DB group first.
4. **Write the changelog entry** for each group that needs one (format below).
5. **Stage only that group** with explicit paths (`git add db/ CHANGELOG_DB.md`, or `git add app.js index.html CHANGELOG.md ...`). Never use `git add -A` or `git add .` when both groups have changes.
6. **Commit** with a short English imperative message, matching the repo history (e.g. `Add changelog view`, `Add Húrin's family and Dor-lómin locations`).
7. **Repeat** steps 4–6 for the other group.
8. **Push** with `git push`. If the branch has no upstream, use `git push -u origin <branch>`.
9. **Report** the commit hashes, the new version numbers, and the push result.

Claude never edits `db/*.json` (see `CLAUDE.md`). Committing them is allowed. Writing `CHANGELOG_DB.md` is allowed, because it lives outside `db/`.

## Changelog format

Both files share one format. The app parses it (`ChangelogRepository.parse` in `app.js`) and shows it behind the „📜 Izmene” button, so the format is strict.

```markdown
## [1.3.0] - 2026-12-04
- Short sentence in Serbian (Latin script).
- Another change.
```

- Add the new entry **at the top**, directly under the intro paragraph. Newest first.
- Heading: `## [MAJOR.MINOR.PATCH] - YYYY-MM-DD`. Use today's date.
- Items: one `- ` bullet per change. No nested lists, no sub-headings.
- Write for app users, in Serbian Latin script. Describe what changed for them, not how the code changed.
- Use the terms from `CLAUDE.md` (e.g. „Vilovnjaci”, never „Vilenjaci”).

**What if there is an unpushed entry from an earlier commit today?** Still add a new version. One commit, one version.

### `CHANGELOG.md` (Code) versioning

- **MAJOR**: big rework or breaking change to URLs or stored data.
- **MINOR**: new feature or view.
- **PATCH**: bug fix, style tweak, small improvement.

### `CHANGELOG_DB.md` (Dictionary) versioning

- **MAJOR**: new database file or schema change.
- **MINOR**: new entries added.
- **PATCH**: corrections to existing entries only.

Build DB items from the diff. Compare `git show HEAD:db/<file>.json` with the working copy and list the added, changed and removed `id`s per file. Link entries with the app's link syntax so they open in the app:

```markdown
## [1.1.0] - 2026-12-04
- Novi likovi: (Hurin)[hurin], (Morven)[morven].
- Nove lokacije: (Dor-lomin)[dor_lomin].
- Ispravljeni opisi: (Turin)[turin].
```

Use the entry's `name` as the link text and its exact `id` as the target. Group by type: likovi, lokacije, rase i narodi, predmeti, porodična stabla, mape. For long lists, name the most important entries and summarize the rest with a count (e.g. „i još 12 likova”).
