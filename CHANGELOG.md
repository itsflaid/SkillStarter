# Changelog

Semua perubahan penting di proyek ini dicatat di file ini.

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/),
dan proyek ini memakai [Semantic Versioning](https://semver.org/lang/id/).

## [Unreleased]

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
