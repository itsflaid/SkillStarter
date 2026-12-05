# Pre-Delivery Checklist

Run this against the finished build. Fix failures, then deliver.

## Frontend
- [ ] Design plan existed before code and was reviewed against the slop list
- [ ] Palette, type, and layout are specific to this subject, not a default cluster
- [ ] No ALL-CAPS eyebrow on every heading, no "→" on every link, no identical-card grid unless content demands it
- [ ] One memorable element, everything else quiet
- [ ] Motion is sparse, purposeful, and respects `prefers-reduced-motion`
- [ ] Copy is real, in the audience's language, with action-named buttons and useful errors and empty states
- [ ] Works at 360px, visible focus, labeled inputs, alt text, AA contrast
- [ ] Loading, empty, and error states exist for every async action

## Backend
- [ ] Every route and action listed in the threat model
- [ ] Server-side schema validation on all inputs, unknown fields rejected
- [ ] Auth via maintained library, cookies HttpOnly + Secure + SameSite
- [ ] Every resource access checks ownership or role server-side, queries scoped by owner or tenant
- [ ] No raw SQL with interpolated input
- [ ] No secrets in client code or git, `.env.example` present, env validated at startup
- [ ] Rate limiting on auth and public write endpoints
- [ ] CORS allowlist, security headers set
- [ ] Uploads (if any) validated, renamed, stored privately
- [ ] Webhooks (if any) signature-verified and idempotent
- [ ] Errors are generic to clients, detailed only in logs
- [ ] Negative authorization case considered (user A cannot read or edit user B's data)

## Final message
- [ ] States what was built in two sentences
- [ ] Lists security notes: what is covered and what the user must still do
- [ ] Labels anything stubbed or mocked
- [ ] Does not claim "fully secure"
