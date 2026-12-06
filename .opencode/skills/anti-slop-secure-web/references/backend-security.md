# Backend: Security Rules

Treat every request as hostile until proven otherwise. Build from the threat model, not from the happy path.

## 1. Input validation

- Validate body, query, params, headers, and cookies on the server with a schema library (zod or valibot). Reject unknown fields (`.strict()`) to block mass assignment.
- Validate type, length, range, format, and allowed values. Limit string lengths and array sizes.
- Never pass raw `request.body` into an ORM `create` or `update`. Pick fields explicitly.
- Client-side validation is UX only, never security.

## 2. Authentication

- Use a maintained library (better-auth, Auth.js, Lucia-style patterns, Supabase Auth). Do not invent session or token schemes.
- If passwords are stored, hash with argon2id (or bcrypt cost 12+) via the library. Never MD5, SHA-1, or plain SHA-256.
- Session cookies: `HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict`), sensible expiry, rotate on login and privilege change, invalidate on logout.
- Do not store tokens in localStorage when a cookie session works.
- Password reset and email verification tokens: random, single-use, short expiry, stored hashed.
- Generic login errors ("email atau password salah"), no account enumeration on login, signup, or reset.
- Add rate limiting and lockout/backoff on login, signup, reset, and OTP endpoints.

## 3. Authorization (the most common real-world hole)

- Authenticate is not authorize. On every route that touches a resource, check that this user may touch this resource.
- Scope queries by owner: `where id = ? AND user_id = session.user.id`. Never fetch by ID alone then check afterward.
- Never trust a user ID, role, price, or tenant ID sent by the client. Derive from the session.
- Admin routes: check role server-side in a shared guard, deny by default.
- Multi-tenant: every table carries tenant ID, every query filters by it. On Supabase, enable RLS on every table and write explicit policies. A table with RLS off and a public anon key is a public table.
- Test the negative case: user A requesting user B's resource must return 403 or 404.

## 4. Database

- ORM or parameterized queries only. Any raw SQL uses bound parameters, never string concatenation or template interpolation of user input.
- Least privilege: the app's DB user cannot drop tables or read other schemas. Separate migration credentials from runtime credentials.
- Use transactions for multi-step writes. Add unique constraints and foreign keys so integrity does not depend on app code alone.
- Soft-delete or audit sensitive records when appropriate. Never log full PII.
- Never expose auto-increment IDs where enumeration matters, prefer UUIDv7 or nanoid for public identifiers.

## 5. XSS, CSRF, and headers

- Frameworks escape by default. Avoid `{@html}`, `dangerouslySetInnerHTML`, `innerHTML`. If user HTML must render, sanitize with a vetted sanitizer (DOMPurify or sanitize-html) on a strict allowlist.
- CSRF: rely on SameSite cookies plus the framework's built-in origin checks. State-changing actions never use GET. For cross-site APIs, require CSRF tokens or custom headers.
- Set security headers: `Content-Security-Policy` (no `unsafe-inline` where avoidable), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `frame-ancestors` (or `X-Frame-Options`), `Permissions-Policy`.
- CORS: explicit origin allowlist. Never `*` with credentials. Never reflect the Origin header blindly.

## 6. Uploads

- Check size limit, MIME by content (magic bytes), and extension allowlist. Reject everything else.
- Rename to random names, store outside the web root or in object storage with private ACLs, serve via signed URLs.
- Never execute or render uploaded content from the app's own origin. Re-encode images when possible.

## 7. Secrets and config

- All secrets in environment variables. Nothing secret in client bundles: in Next.js only `NEXT_PUBLIC_*` reaches the browser, in SvelteKit only `PUBLIC_*`. Never prefix a secret that way.
- `.env` in `.gitignore`. Provide `.env.example` with placeholder values. Validate env at startup with a schema so the app fails fast.
- Supabase: the service role key is server-only. The anon key is public by design, which is why RLS must be on.
- If a secret was ever committed, tell the user to rotate it. Deleting the commit is not enough.

## 8. Rate limiting and abuse

- Limit by IP and by account on auth and expensive endpoints. Use the platform's edge limits or a store-backed limiter (Upstash, Redis, DB). In-memory limiters do not work on serverless.
- Cap request body size and pagination `limit` (for example max 100).
- Add bot protection (Turnstile or similar) on public forms that send email or write data.

## 9. Webhooks, payments, and outbound requests

- Verify webhook signatures with the provider's secret. Make handlers idempotent (store event IDs).
- Never trust a client-sent price or "paid" flag. Compute totals and confirm payment status server-side.
- SSRF: if the server fetches user-supplied URLs, allowlist hosts and block private and metadata IP ranges.

## 10. Errors, logging, dependencies

- Clients get generic messages and a correlation ID. Stack traces, SQL errors, and internals stay in server logs.
- Never log passwords, tokens, session IDs, full card data, or full request bodies on auth routes.
- Pin dependencies with a lockfile, run `npm audit` (or equivalent), prefer well-maintained packages. Remove unused ones.
- Return correct status codes (401 unauthenticated, 403 forbidden, 404 hidden resource, 422 validation, 429 rate limited).

## 11. What to hand back to the user

Some protections live outside the code. List the ones that apply in the final message:

- Environment variables to set, and which are secret
- RLS or DB permissions to enable
- Edge or CDN rate limits and WAF
- HTTPS and HSTS at the host
- Backups, key rotation, and monitoring
