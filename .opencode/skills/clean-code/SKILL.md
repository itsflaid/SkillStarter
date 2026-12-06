---
name: clean-code
description: Write and refactor code so it is readable, small, and easy to change. Use whenever writing, reviewing, or refactoring code in any language, including requests like "bikinin fitur", "rapihin kode", "refactor", "review kode", "kode ini berantakan", or when generating new functions, components, modules, hooks, services, or API handlers. Covers naming, function size, nesting, types, error handling, duplication, abstraction timing, and matching the existing codebase.
---

# Clean Code

The next reader (a teammate, an AI agent, or you in three months) should understand the code in one pass and change it without fear.

## Precedence

1. **Match the codebase first.** In an existing project, its conventions beat the rules below: naming, folder layout, formatting, error style, test style. Never restyle code you were not asked to touch.
2. Apply the rules below to the code you write or change.

## Rules

**Naming**
- Names reveal intent. Functions are verbs (`calculateTotal`), values are nouns (`totalPrice`), booleans read as questions (`isActive`, `hasAccess`).
- Avoid vague names: `data`, `info`, `temp`, `handle`, `process`, `manager`, `util`, `helper`.
- Put units in the name when ambiguous (`timeoutMs`, `sizeBytes`).
- No private abbreviations. `id`, `url`, `db` are fine.

**Functions**
- One job. If describing it needs "and", split it.
- Roughly 30 lines and 3 parameters as a smell threshold. More parameters: take one options object.
- Guard clauses and early returns instead of nesting deeper than 2 levels.
- No boolean flag parameters that switch behavior. Write two functions.
- Keep pure logic separate from I/O so the logic is testable.

**Types and data**
- Explicit types at module boundaries (exports, API input and output). Infer inside.
- No `any`. Use `unknown` and narrow it.
- Make invalid states unrepresentable: a union type beats two booleans that must not both be true.
- Name magic numbers and strings as constants. Prefer immutable data.

**Errors**
- Never swallow errors (no empty `catch`). Catch only where you can act on it.
- Error messages say what failed and with which identifier.
- Validate at the edges (request, form, env, external API). Trust internal types after that.
- Do not use exceptions for normal control flow.

**Duplication and abstraction**
- Rule of three: duplicate once, extract on the third use.
- The wrong abstraction costs more than duplication. Do not extract to look tidy.
- No speculative generality: no extra options, hooks, layers, or config nobody asked for.
- Prefer composition over inheritance.

**Dead weight**
- No unused imports, variables, parameters, or functions.
- No commented-out code. Git remembers.
- No leftover `console.log` or debug code.

**Structure**
- One module, one responsibility. Colocate code that changes together.
- Dependencies flow one way (UI to logic to data). No circular imports.
- A file past ~300 lines deserves the question "should this split?"

**Performance**
- Write the clear version first. Optimize only with a measurement, except for obvious traps (N+1 queries, unbounded loops, loading everything into memory).

## Workflow

1. Read the neighboring code first and note its conventions.
2. Write the simplest version that works.
3. Review pass: names, nesting, function size, error paths, dead code.
4. If a piece still needs a comment to be understood, try renaming or extracting first. Comments follow the `anti-slop-comments` skill if present.

## Refactoring

Refactor only when asked, or when it is required to make the requested change safe. Behavior must stay identical. Work in small steps and run existing tests. Follow the `stay-in-scope` skill if present: do not refactor "while you are there".

## Before/after examples

See `references/examples.md`.
