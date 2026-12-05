---
name: conventional-commits
description: Tulis pesan commit dengan format Conventional Commits (feat, fix, chore, dst). Pakai tiap kali bikin atau merapikan commit message.
---

# Conventional Commits

Format: `<type>(<scope>): <deskripsi singkat>`

- `feat` fitur baru, `fix` perbaikan bug, `refactor` ubah struktur tanpa ubah perilaku
- `docs`, `test`, `chore`, `perf`, `ci`, `build`
- Deskripsi imperatif, huruf kecil, tanpa titik di akhir, maksimal ~72 karakter
- Breaking change: tambah `!` setelah type/scope dan jelaskan di footer `BREAKING CHANGE:`
