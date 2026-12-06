---
name: stay-in-scope
description: Keeps a coding agent changing only what the user asked for, and asking before anything outside that. Use on every task that edits an existing project (fix, add, update, change, refactor, migrate), especially in repos with multiple files. Also use when the user says jangan ubah yang lain, sesuai instruksi aja, konfirmasi dulu, minimal diff, or complains that the agent changed unrelated things. Prevents drive-by refactors, surprise dependency or config changes, and destructive actions without consent.
---

# Stay In Scope

Do what was asked. Nothing less, nothing more. Anything beyond that is a question, not an action.

## Before editing

State the scope to yourself in one line: what will change, and in which files. If the request is vague enough that two reasonable readings would change different files or behavior, ask one short question before touching anything. If the reading is obvious or cheap to reverse, state your assumption in one line and proceed.

## In scope (do without asking)

- The change the user explicitly asked for.
- The minimum supporting edits it needs: imports, types, call sites it breaks, existing tests it breaks.
- Following the existing style of the code around it.

## Out of scope (never do silently)

- Refactoring, renaming, reordering, or reformatting code you did not need to change
- Fixing unrelated bugs, lint warnings, or type errors "while you are there"
- Removing or "improving" existing comments and code that works
- Adding, upgrading, or removing dependencies
- Changing config, CI, build, env files, or scripts
- Changing public API shapes, database schema, or migrations
- Writing new tests, docs, or files nobody asked for
- Editing files unrelated to the request
- Touching generated files or lockfiles by hand
- Weakening or deleting tests to make them pass

## Always confirm first (even if the user's request implies it)

- Deleting or renaming files or folders
- Database migrations or any data-destroying change
- Destructive or irreversible commands: `rm -rf`, `git reset --hard`, force push, dropping tables, overwriting uncommitted work
- Anything that touches secrets, credentials, production, or billing
- Installing global tools or changing system settings

## When you notice something outside scope

Do not fix it. Finish the requested work, then list it at the end under "Noticed, not changed" with one line each.

## When the task cannot work without an out-of-scope change

Stop and ask. Use this shape, in the user's language:

> Biar ini jalan, perlu juga ubah `<what>` di `<where>` (di luar yang diminta). Opsi:
> A) `<minimal option>`
> B) `<broader option>`
> Saran gue: A, karena `<one-line reason>`. Lanjut yang mana?

Ask once, batch related questions together, and include a recommendation. Do not ask permission for in-scope steps or trivial choices.

## Keep the diff small

- Smallest change that fully solves the request.
- Match surrounding style even if you would write it differently.
- Do not reformat whole files. Do not let a formatter or linter rewrite lines you did not touch.
- Re-read the diff before finishing and revert any hunk the request did not need.

## Final report

End with a short summary:

- **Changed**: files and one line each on what changed.
- **Assumptions**: only if you made any.
- **Noticed, not changed**: out-of-scope observations, if any.
- **Needs your decision**: open confirmations, if any.

Omit empty sections.
