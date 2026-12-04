---
name: "anti-slop-secure-web"
description: Build web projects (landing pages, dashboards, SaaS, CRUD apps, portfolios, booking or catalog sites) with a distinctive, non-generic frontend AND a secure backend. Use this skill whenever the user asks to create, scaffold, redesign, or audit a website or web app, even if they only say "bikinin web", "buatin projek", "landing page", "app", or mention Next.js, SvelteKit, Drizzle, Prisma, Supabase, Neon, auth, login, API, or database. Also use it when reviewing an existing web project for UI genericness or security holes. Enforces a design-plan-first workflow against "AI slop" visuals and a threat-model-first workflow for auth, validation, authorization, and data access.
---

# Anti-Slop Secure Web

Two promises on every web project: the frontend looks like someone made choices for this specific subject, and the backend does not leak, trust client input, or skip authorization.

## Workflow

Follow these phases in order. Do not jump to code.

### 1. Intake (keep it short)

Pin down, from the brief or by stating assumptions:

- **Subject and audience**: what is this, who uses it, what is the one main job of the page or app.
- **Data and auth**: does it store user data, need login, take payments, accept uploads.
- **Stack**: never assume one. The stack comes from the discussion.
  - If the user names a stack or an existing repo, use it as-is.
  - If not, propose one that fits this project (scope, SEO needs, auth and data needs, hosting target, what the user already knows) with a one-line reason, and confirm only when it is a real fork in the road.
  - Whatever the stack, auth uses a maintained library suited to it, never hand-rolled. The security rules in the references are stack-agnostic; framework-specific notes apply only when that framework is in use.
- **Language**: write UI copy in the audience's language. If the brief is in Indonesian, the UI is Indonesian.

Ask at most one or two questions, and only if the answer changes the build. Otherwise state assumptions in one line and proceed.

### 2. Plan before code (write it out, briefly)

Produce two mini-plans:

**Design plan** (details in `references/frontend-anti-slop.md`)
- Palette: 4-6 named hex values specific to the subject
- Type: typefaces and their roles
- Layout concept in one sentence plus an ASCII wireframe of the hero
- The one memorable element
- Slop review: compare the plan against the slop list, revise anything that is a default, say what changed

**Threat model lite** (details in `references/backend-security.md`)
- Assets: what is worth protecting (accounts, PII, payments, content)
- Actors: anonymous visitor, logged-in user, other tenant, admin
- Entry points: every route, form, upload, webhook, and API endpoint
- For each entry point: who may call it, what input it takes, what it may touch

### 3. Build backend first

Order: schema, auth, authorization, validation, routes, then UI wiring. The non-negotiables:

1. Validate all input on the server with a schema (zod or valibot). Never trust the client.
2. Authenticate with a maintained library. Never hand-roll password hashing or sessions.
3. Authorize on every request, server-side, by checking ownership or role against the resource, not just login state (prevents IDOR).
4. Use the ORM or parameterized queries. No string-built SQL.
5. Secrets live in env vars, never in client bundles or git. Ship an `.env.example` with fake values.
6. Rate-limit auth, signup, password reset, and any expensive or public write endpoint.
7. Return generic errors to clients. Log details server-side, never secrets or tokens.

Read `references/backend-security.md` for the full rules before writing routes.

### 4. Build frontend

Follow the design plan exactly. Quality floor without announcing it: responsive to mobile, visible keyboard focus, `prefers-reduced-motion` respected, sufficient contrast, semantic HTML, real loading, empty, and error states. Read `references/frontend-anti-slop.md` before writing any markup.

If the built-in `frontend-design` skill is available, use it alongside this one. This skill adds the security and workflow layer on top.

### 5. Self-review, then deliver

Run `references/checklist.md` against what you built. Fix failures before presenting. In the final message, include:

- What was built (two sentences max)
- **Security notes**: what is protected and how, plus anything the user must do themselves (set env vars, enable RLS, configure edge rate limits, rotate keys)
- Anything deliberately left out

Do not claim the app is "fully secure". Say what was covered and what was not.

## Guardrails

- Never put real secrets, keys, or tokens in generated code, even as examples.
- Never disable security features (CSRF, CORS restrictions, RLS, validation) just to make something work. Fix the cause.
- If the user asks for something insecure (store plaintext passwords, expose admin without auth, wildcard CORS with credentials), say so directly, explain the risk in one or two sentences, and build the safe version instead.
- Keep code honest: if a feature is stubbed or mocked, label it clearly in code and in the final message.
