# Changelog

Semua perubahan penting di proyek ini dicatat di file ini.

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/),
dan proyek ini memakai [Semantic Versioning](https://semver.org/lang/id/).

## [Unreleased]

### Added

- 16 skill komunitas (dipin ke SHA): ponytail (+review, audit), caveman, grill-me, grilling, handoff, diagnosing-bugs, tdd, systematic-debugging, verification-before-completion, impeccable, hallmark, diagram-design, security-audit, humanizer. Preset baru: `lean`, `planning-debug`.
- Kategori baru: Framework Web, Library UI & Animasi, Database & Auth, Mobile. "Backend & Database" dipecah jadi "Backend & API" dan "Database & Auth", "Git & Workflow" jadi "Workflow & Tooling".
- 85 skill pihak ketiga (dipin ke SHA): GSAP, Three.js/R3F, Framer Motion, shadcn, Tailwind, UnoCSS, Next.js, Svelte, Vue, Nuxt, Angular, React Router, Hono, Cloudflare, Prisma, Firebase, Convex, MongoDB, Redis, Upstash, Turso, PlanetScale, Clerk, Expo, Playwright, Vitest.
- Preset per library dengan auto-detect dari `package.json`: `gsap`, `threejs`, `nextjs`, `svelte`, `vue`, `nuxt`, `angular`, `shadcn-tailwind`, `prisma`, `firebase`, `convex`, `clerk`, `upstash`, `expo`.

- Skill Backend & API: NestJS (resmi), FastAPI (resmi), Laravel (resmi), prinsip desain API REST/GraphQL, backend Node.js, dan OpenAPI. Preset baru: `nestjs`, `backend-api`.

### Changed

- `react-best-practices` pindah ke Framework Web; `supabase-postgres-best-practices` dan `neon-postgres` pindah ke Database & Auth.
- `nextjs-fullstack` dan `sveltekit-fullstack` sekarang ikut memuat preset `nextjs` dan `svelte`.

## [0.3.0] - 2026-12-06

### Added

- Ajakan kontribusi di akhir `list --available`, lengkap dengan tautan ke repo.

## [0.1.0] - 2026-12-05

### Added

- `init` interaktif: pilih agent, preset (auto-detect dari `package.json`), dan skill.
- Command `add`, `use`, `remove`/`rm`, `sync`, `update`, `list`/`ls`, `registry`, dan `publish`.
- Skill mentah dan preset (boleh `extends` preset lain) dari registry.
- Source skill: `./relatif`, `github:owner/repo/path[@ref]`, dan `local:/path`.
- Dukungan agent `claude-code`, `opencode`, `codex`, `agents`, dan `dir:<path>` (projek & global).
- Lockfile `skills.lock.json` pin ke commit SHA + hash isi skill.
- Update dengan tampilan diff sebelum apply; source yang sudah dipin `@sha` di-skip.
- Registry bawaan `registry/` dengan 19 skill dan 7 preset.
- Banner ASCII merah `SKILLSTARTER` di setiap command.
- Tampilan `list --available` yang lebih rapi (kolom, warna, separator).
- `AGENTS.md` otomatis ditulis/diperbarui (bisa dimatikan dengan `--no-agents-md`).
- Dukungan `GITHUB_TOKEN` (opsional) untuk repo private dan menghindari rate limit.
- Cache registry di `~/.skillstarter/cache/` agar tetap jalan offline.

### Security

- Install hanya download + copy file; script di dalam skill tidak pernah dijalankan.
- Download dibatasi: symlink/hardlink dibuang, maksimal 20MB dan 2000 file per skill.
- `remove` hanya menyentuh folder yang tercatat di lockfile.
- Folder yang bukan hasil skillstarter atau sudah diedit manual tidak ditimpa tanpa `--force`.

[Unreleased]: https://github.com/itsflaid/SkillStarter/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/itsflaid/SkillStarter/releases/tag/v0.3.0
[0.1.0]: https://github.com/itsflaid/SkillStarter/releases/tag/v0.1.0
