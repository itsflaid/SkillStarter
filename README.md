# skillstarter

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
skillstarter use sveltekit-full            # pasang preset
skillstarter add anti-slop-secure-web      # pasang skill mentah dari registry
skillstarter add github:owner/repo/skills/foo          # langsung dari GitHub
skillstarter add owner/repo/skills/foo@a1b2c3d         # shorthand, dipin ke commit
skillstarter add local:~/dev/skills/wip --link         # symlink, edit sekali semua projek ikut
skillstarter remove <skill|preset>         # cuma hapus yang tercatat di lockfile
skillstarter sync                          # pasang ulang sesuai lockfile (laptop lain / CI)
skillstarter update [skill]                # cek versi baru, tampilkan diff, baru apply
skillstarter list [--available]            # terpasang / isi registry
skillstarter registry add <nama> <source>  # tambah sumber katalog
skillstarter publish <folder-skill>        # daftarin skill ke registry.json lokal
```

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

Default registry: `github:itsflaid/skills` (file `registry.json` di root repo itu). Contoh lengkap ada di `examples/skills-repo/`.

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

Rilis ke npm: `npm publish` (script `prepublishOnly` jalanin typecheck + build + test dulu).

MIT
