# skillstarter

[![npm version](https://img.shields.io/npm/v/skillstarter.svg)](https://www.npmjs.com/package/skillstarter)
[![npm license](https://img.shields.io/npm/l/skillstarter.svg)](LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D22-339933?logo=nodedotjs&logoColor=white)](package.json)

Package manager buat **skill agent** (`SKILL.md` + folder pendukungnya). Pilih skill mentah atau **preset** (gabungan beberapa skill), dan otomatis terpasang ke projek buat Claude Code, OpenCode, Codex, atau folder custom.

```bash
npx skillstarter init
```

## Konsep

| Istilah | Artinya |
|---|---|
| **Skill mentah** | Satu folder skill apa adanya (`SKILL.md`, plus `references/`, `scripts/`, dst kalau ada). Disalin utuh, nggak diubah. |
| **Preset** | Daftar skill mentah, boleh `extends` preset lain. Contoh: `sveltekit-full` = `web-secure` + `conventional-commits`. |
| **Registry** | Satu file `registry.json` (di repo GitHub, URL, atau folder lokal) yang isinya skill + preset. Boleh lebih dari satu. |
| **Manifest** | `skills.json` di projek: agent, preset, dan skill yang dipilih. Di-commit. |
| **Lockfile** | `skills.lock.json`: SHA commit + hash isi tiap skill. Di-commit, biar `sync` di device lain hasilnya sama persis. |

## Command

```bash
skillstarter init                          # interaktif: agent, preset (auto-detect dari package.json), skill
skillstarter add                           # interaktif: pilih skill (per kategori) / preset, lalu pasang
skillstarter add anti-slop-secure-web      # pasang skill mentah dari registry (non-interaktif)
skillstarter add fe-design --preset        # pasang preset (non-interaktif)
skillstarter add github:owner/repo/skills/foo          # langsung dari GitHub
skillstarter add owner/repo/skills/foo@a1b2c3d         # shorthand, dipin ke commit
skillstarter add local:~/dev/skills/wip --link         # symlink, edit sekali semua projek ikut
skillstarter remove                        # interaktif: pilih skill/preset yang mau dihapus
skillstarter remove <skill|preset>         # hapus langsung (non-interaktif)
skillstarter sync                          # pasang ulang sesuai lockfile (laptop lain / CI)
skillstarter update [skill]                # cek versi baru, tampilkan diff, baru apply
skillstarter list [--available]            # terpasang / isi registry
skillstarter registry add <nama> <source>  # tambah sumber katalog
skillstarter publish <folder-skill>        # daftarin skill ke registry.json lokal
```

Mode interaktif `add`: `?/?` pindah, `Enter` masuk/konfirmasi, `Space` centang skill/preset, `Esc` kembali.

Flag umum: `-g/--global` (pasang ke home, bukan projek), `-a/--agent claude-code,opencode,codex,agents,dir:<path>`, `--force`, `--no-agents-md`.

### Folder tujuan per agent

| Agent | Projek | Global |
|---|---|---|
| `claude-code` | `.claude/skills` | `~/.claude/skills` |
| `opencode` | `.opencode/skills` | `~/.config/opencode/skills` |
| `codex` | `.agents/skills` | `~/.codex/skills` |
| `agents` | `.agents/skills` | `~/.agents/skills` |
| `dir:<path>` | path relatif bebas, misal `dir:.cursor/skills` | |

Path tiap agent bisa berubah antar versi. Kalau ada yang beda, override di `~/.skillstarter/config.json`:

```json
{ "agentDirs": { "opencode": { "project": ".agents/skills", "global": ".config/opencode/skills" } } }
```

Folder tujuan yang sama (misal `codex` dan `agents`) otomatis digabung, jadi cuma dipasang sekali.

## Registry

```json
{
  "version": 1,
  "skills": {
    "anti-slop-secure-web": { "source": "./skills/anti-slop-secure-web", "description": "…", "tags": ["web"] },
    "frontend-design": { "source": "github:orang/repo/skills/frontend-design@a1b2c3d" }
  },
  "presets": {
    "web-secure": ["anti-slop-secure-web", "frontend-design"],
    "sveltekit-full": {
      "description": "SvelteKit + Drizzle",
      "extends": ["web-secure"],
      "skills": ["drizzle-migrations"],
      "detect": { "deps": ["@sveltejs/kit", "drizzle-orm"] },
      "agentsMd": "Baca skill X sebelum bikin auth."
    }
  }
}
```

- `source` boleh `./relatif` (relatif ke lokasi registry), `github:owner/repo/path[@ref]`, atau `local:/path`.
- `detect.deps`: kalau semua dependency itu ada di `package.json`, `init` otomatis nyaranin preset ini.
- `agentsMd`: catatan yang ikut ditulis ke blok `AGENTS.md`.

Default registry: folder `registry/` di repo ini (`github:itsflaid/SkillStarter/registry`). Karena dibaca langsung dari GitHub, nambah skill atau ganti preset cukup `git push`, nggak perlu `npm publish`.

### Isi registry bawaan

Skill sendiri ada di `registry/skills/`, sisanya nunjuk ke repo orang lain dan **dipin ke commit SHA** (nggak ikut berubah kalau repo aslinya diubah). `list --available` nampilin lisensi tiap skill.

| Preset | Isi |
|---|---|
| `fe-design` | frontend-design, web-design-guidelines, frontend-ui-engineering, accessibility-engineering |
| `anti-slop` | anti-slop-secure-web, frontend-design |
| `backend-optimized` | supabase-postgres-best-practices, neon-postgres, performance-optimization, api-and-interface-design |
| `backend-secure` | anti-slop-secure-web, security-and-hardening, sharp-edges |
| `lean` | ponytail, ponytail-review, verification-before-completion |
| `planning-debug` | grill-me, grilling, diagnosing-bugs, handoff |
| `code-audit` | audit-context-building, code-review-and-quality, differential-review, sharp-edges, fp-check, variant-analysis, code-audit-report |
| `sveltekit-fullstack` | fe-design + backend-optimized + backend-secure + conventional-commits |
| `nextjs-fullstack` | fe-design + backend-optimized + backend-secure + nextjs + react-best-practices + conventional-commits |
| `nextjs` | next-performance, next-bundle-optimizer, next-dev-loop, next-cache-components-optimizer |
| `nestjs` | nestjs, nestjs-feature, nestjs-auth |
| `backend-api` | api-and-interface-design, api-design-principles, nodejs-backend, openapi-spec-generation |
| `svelte` | svelte-core-bestpractices, svelte-code-writer |
| `vue` | vue, vue-best-practices, vue-router-best-practices, vue-pinia-best-practices, vue-testing-best-practices |
| `nuxt` | vue + nuxt, nuxt-ui, vite |
| `angular` | angular-developer, angular-new-app |
| `gsap` | gsap-core, gsap-timeline, gsap-scrolltrigger, gsap-plugins, gsap-utils, gsap-react, gsap-performance, gsap-frameworks |
| `threejs` | threejs-* (8 skill), r3f-best-practices, three-best-practices |
| `shadcn-tailwind` | shadcn, tailwind-design-system |
| `prisma` | prisma-orm-setup, prisma-client-api, prisma-cli, prisma-postgres-setup, prisma-upgrade-v7 |
| `firebase` | firebase-basics, firebase-firestore, firebase-auth-basics, firebase-security-rules-auditor |
| `convex` | convex, convex-auth, convex-optimize |
| `clerk` | clerk, clerk-setup, clerk-nextjs-patterns, clerk-react-patterns, clerk-vue-patterns, clerk-webhooks |
| `upstash` | upstash-redis-js, upstash-ratelimit-js, upstash-qstash-js, upstash-workflow-js |
| `expo` | react-native-skills, expo-native-ui, expo-data-fetching, expo-animation, eas-update |

Sumber skill pihak ketiga: `anthropics/skills`, `vercel-labs/agent-skills`, `addyosmani/agent-skills`, `supabase/agent-skills`, `neondatabase/agent-skills`, `trailofbits/skills`, plus repo resmi library: `greensock/gsap-skills`, `vercel/next.js`, `nestjs/agent-skills`, `fastapi/fastapi`, `laravel/boost`, `sveltejs/ai-tools`, `angular/skills`, `shadcn-ui/ui`, `nuxt/ui`, `prisma/skills`, `firebase/agent-skills`, `get-convex/agent-skills`, `expo/skills`, dan lainnya (lihat `list --available`). Skill komunitas: `vuejs-ai/skills`, `antfu/skills`, `CloudAI-X/threejs-skills`, `emalorenzo/three-agent-skills`, `patricio0312rev/skills`, `wshobson/agents`, `DietrichGebert/ponytail`, `mattpocock/skills`, `obra/superpowers`, `pbakaus/impeccable`, `Nutlope/hallmark`, `cathrynlavery/diagram-design`, `cloudflare/security-audit-skill`, `blader/humanizer`, `JuliusBrussee/caveman`. Lisensinya MIT / Apache-2.0, kecuali skill Trail of Bits yang **CC-BY-SA-4.0** (di-link, nggak disalin ke repo ini; kalau skill-nya kamu modifikasi lalu bagikan, ikuti aturan ShareAlike). Mau update versinya? Ganti SHA di `registry/registry.json`, lalu `skillstarter add <skill>` ulang.

**Banyak registry:** `skillstarter registry add kawan github:kawan/skills`. Kalau id yang sama ada di dua registry, tulis pakai prefix: `skillstarter add kawan/frontend-design`.

## Keamanan (yang sengaja dibikin)

- **Skill = prompt yang dijalanin agent lu.** Baca dulu skill orang sebelum dipasang. skillstarter nggak mereview isinya.
- **Nggak ada yang dieksekusi.** Install cuma download + copy file. Script di dalam skill nggak pernah dijalanin.
- **Lockfile pin ke commit SHA.** Branch bisa berubah, SHA nggak. Perubahan baru masuk lewat `update` yang nampilin diff dulu. Source yang ditulis `@a1b2c3d` di registry di-skip `update`-nya.
- **Download dibatasi:** symlink/hardlink dibuang, maksimal 20MB dan 2000 file per skill.
- **Hapus & timpa itu aman:** `remove` cuma nyentuh folder yang tercatat di lockfile. Folder yang bukan hasil skillstarter, atau yang udah kamu edit manual, nggak ditimpa/dihapus kecuali pakai `--force`.

## Catatan

- `GITHUB_TOKEN` (opsional) dipakai buat repo private dan menghindari rate limit. Resolve SHA lewat `git ls-remote` dulu (nggak kena rate limit API), baru fallback ke API.
- `local:` itu path absolut di mesin lu, jadi nggak portabel antar device. Buat skill yang mau dipakai di banyak laptop, taruh di repo registry dan pakai source `./relatif`.
- Registry yang pernah berhasil dimuat di-cache di `~/.skillstarter/cache/`, jadi masih jalan offline.

## Development

```bash
npm install
npm run typecheck && npm test
npm run build        # hasil di dist/cli.js
npm link             # coba lokal: skillstarter --help
```

Registry ada di `registry/` (bukan bagian paket npm). Tes pakai fixture lokal di `tests/fixtures/registry` supaya nggak butuh network.

## Rilis

Rilis otomatis lewat GitHub Actions (`.github/workflows/publish.yml`), dipicu tag `v*.*.*`:

```bash
npm version patch   # atau minor/major, otomatis bikin commit + tag
git push --follow-tags
```

Workflow menjalankan typecheck + build + test, publish ke npm via **OIDC trusted publishing** (tanpa token npm), lalu membuat GitHub Release. `ci.yml` jalan di setiap push/PR (matrix OS + Node) plus smoke test tarball hasil `npm pack`.

Sekali setup: di npmjs.com → package `skillstarter` → **Settings → Trusted Publisher → GitHub Actions**, isi owner `itsflaid`, repo `SkillStarter`, workflow `publish.yml`. Setelah itu rilis berikutnya cukup push tag.

`npm publish` manual juga masih bisa, tapi kena OTP/2FA.

MIT
