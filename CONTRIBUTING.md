# Kontribusi ke SkillStarter

Terima kasih mau ikut kontribusi. Dokumen ini fokus ke cara **menambahkan skill** ke registry SkillStarter.

## Cara kontribusi

Ada 2 cara umum:

1. **Menambah skill ke registry repo ini** (lewat Pull Request).
2. **Membuat registry sendiri** (kalau kamu mau maintain katalog skill milikmu sendiri).

Di bawah ini langkah untuk opsi 1.

---

## Prasyarat

- Git
- Node.js >= 20
- npm
- Akun GitHub (untuk fork & PR)

Cek versi:

```bash
node -v
npm -v
```

---

## Opsi A — Menambahkan skill buatan sendiri (skill lokal di repo ini)

Pakai cara ini kalau file skill-nya memang mau disimpan di repo ini.

### 1. Fork dan clone repo

1. Fork repo `itsflaid/SkillStarter` di GitHub.
2. Clone fork kamu:

```bash
git clone https://github.com/<username-kamu>/SkillStarter.git
cd SkillStarter
```

3. Install dependency:

```bash
npm install
```

### 2. Buat branch baru

```bash
git checkout -b add-skill-<nama-skill>
```

Contoh:

```bash
git checkout -b add-skill-my-cool-skill
```

### 3. Buat folder skill

Buat folder baru di dalam `registry/skills/`:

```text
registry/skills/<nama-skill>/
```

Contoh:

```text
registry/skills/my-cool-skill/
```

### 4. Buat file `SKILL.md`

Di dalam folder skill, buat file `SKILL.md` dengan frontmatter `name` dan `description`:

```md
---
name: my-cool-skill
description: Jelaskan singkat kapan skill ini dipakai dan apa fungsinya.
---

# Judul Skill

Tulis instruksi skill di sini.
```

Aturan penting:
- `name` harus sama dengan nama folder/id skill.
- `description` wajib diisi (singkat dan jelas).
- Gunakan nama folder huruf kecil, angka, `-`, `_`, atau `.` (tanpa spasi).

Kamu juga boleh menambah file pendukung di folder skill yang sama (mis. `references/`, contoh, script), tapi `SKILL.md` tetap wajib.

### 5. Daftarkan skill ke `registry/registry.json`

Tambahkan entry baru di bagian `"skills"` pada `registry/registry.json`.

Contoh:

```json
"my-cool-skill": {
  "source": "./skills/my-cool-skill",
  "description": "Jelaskan singkat fungsi skill.",
  "license": "MIT",
  "tags": ["workflow"],
  "category": "workflow"
}
```

Keterangan field:
- `source` (wajib): untuk skill lokal di repo ini, pakai path relatif `./skills/<nama-skill>`.
- `description` (disarankan): deskripsi singkat.
- `license` (disarankan): lisensi skill (contoh `MIT`).
- `tags` (opsional): tag bebas.
- `category` (disarankan): salah satu kategori yang dipakai registry:
  - `frontend` (Frontend & Desain)
  - `backend` (Backend & Database)
  - `security` (Keamanan)
  - `audit` (Review & Audit)
  - `workflow` (Git & Workflow)

> Kalau ragu kategori, pilih yang paling dekat. Skill tanpa `category` tetap valid, tapi akan masuk grup "Lainnya".

### 6. (Opsional) Pakai perintah `publish` untuk bantu daftar

Kamu juga bisa pakai command ini untuk menambahkan/memperbarui entry skill lokal ke `registry.json`:

```bash
npm run build
node dist/cli.js publish ./registry/skills/my-cool-skill --registry ./registry/registry.json
```

Lalu cek lagi hasilnya di `registry/registry.json` dan lengkapi field seperti `category`, `tags`, atau `license` bila perlu.

### 7. Cek format & test

Jalankan:

```bash
npm run typecheck
npm test
npm run build
```

Pastikan semua lolos.

### 8. Coba tampilkan di daftar skill

```bash
node dist/cli.js list --available
```

Pastikan skill kamu muncul di kategori yang benar.

### 9. Commit

Gunakan Conventional Commits. Contoh:

```bash
git add registry/skills/my-cool-skill registry/registry.json
git commit -m "feat(registry): add my-cool-skill"
```

### 10. Push dan buat Pull Request

```bash
git push -u origin add-skill-<nama-skill>
```

Lalu buka GitHub dan buat Pull Request ke `main`.

Di deskripsi PR, sertakan:
- nama skill
- fungsi singkat skill
- kategori yang dipilih
- sumber/lisensi (kalau relevan)

---

## Opsi B — Menambahkan skill dari repo GitHub lain (source eksternal)

Pakai cara ini kalau skill-nya sudah ada di repo GitHub lain dan kamu hanya ingin mendaftarkannya ke katalog.

### 1. Fork, clone, dan buat branch

Sama seperti Opsi A langkah 1–2.

### 2. Tambahkan entry ke `registry/registry.json`

Tambahkan item di bagian `"skills"` dengan source GitHub:

```json
"nama-skill": {
  "source": "github:owner/repo/path/ke/skill@<commit-sha>",
  "description": "Deskripsi singkat skill.",
  "license": "MIT",
  "tags": ["workflow"],
  "category": "workflow"
}
```

Contoh format source:

```text
github:owner/repo/skills/nama-skill@<commit-sha>
```

Catatan:
- Disarankan pakai **commit SHA** (pin) supaya hasil install konsisten.
- Pastikan path mengarah ke folder skill yang berisi `SKILL.md`.
- Pastikan lisensi skill asal memperbolehkan penggunaan/pendistribusian.

### 3. Cek, commit, dan PR

Jalankan cek:

```bash
npm run typecheck
npm test
npm run build
node dist/cli.js list --available
```

Lalu commit dan buka PR (sama seperti Opsi A langkah 9–10).

---

## Checklist sebelum PR

- [ ] Folder skill punya `SKILL.md` dengan frontmatter `name` + `description`
- [ ] ID skill konsisten (nama folder / key registry)
- [ ] `source` di `registry/registry.json` benar
- [ ] `category` sesuai
- [ ] `npm run typecheck` lolos
- [ ] `npm test` lolos
- [ ] `npm run build` lolos
- [ ] Skill muncul di `node dist/cli.js list --available`

## Tips

- Jaga deskripsi tetap singkat dan jelas (bahasa Indonesia lebih baik untuk registry ini).
- Jangan memasukkan secret/token ke dalam skill.
- Kalau skill butuh referensi panjang, taruh di file pendukung (mis. `references/`) agar `SKILL.md` tetap fokus.
