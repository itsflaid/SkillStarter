---
name: code-audit-report
description: Audit kode dan hasilkan laporan AUDIT.md berisi temuan berbukti plus daftar tugas yang bisa langsung dieksekusi agent lain. Pakai saat diminta audit, review repo, cari bug, atau "cek kode ini".
---

# Code Audit Report

Tujuan: temuan yang bisa dibuktikan, urut prioritas, dan bisa dieksekusi tanpa tanya balik. Audit-nya sendiri **tidak mengubah kode** kecuali diminta.

## 1. Petakan dulu sebelum menilai
- Baca struktur repo, entry point (route, handler, job), dan batas kepercayaan (input user, webhook, env, DB, pihak ketiga).
- Catat stack dan konvensi yang dipakai. Temuan harus relevan dengan stack itu, bukan checklist generik.
- Kalau repo besar, sebutkan bagian yang di-scope dan yang dilewati.

## 2. Periksa per lapis, urut risiko
1. **Keamanan**: authn/authz, validasi input, injection, secret di kode/log, CORS/CSRF, rate limit, akses data lintas user.
2. **Kebenaran**: error handling, race condition, transaksi, edge case, tipe/null yang bocor.
3. **Performa**: N+1, query tanpa index, tanpa pagination, kerja berat di request path, bundle/render yang boros.
4. **Maintainability**: duplikasi, coupling, kode mati, test yang hilang di jalur kritis.

## 3. Aturan bukti
- Setiap temuan wajib punya `path:baris` dan penjelasan **kenapa** itu masalah (dampak nyata, bukan "best practice").
- Tandai keyakinan: `pasti` (sudah dilacak ke sumber), `kemungkinan` (butuh dicek), `spekulasi` (jangan dimasukkan kecuali dijelaskan).
- Jangan menuduh dari pola saja. Telusuri data dari sumber sampai titik bahaya, atau tulis bahwa belum terverifikasi.
- Jalankan yang tersedia (typecheck, lint, test) dan laporkan hasilnya. Tulis apa yang **tidak** sempat dicek.

## 4. Tingkat keparahan
- **Kritis**: bisa dieksploitasi sekarang / data bocor / kehilangan data.
- **Tinggi**: bug atau celah nyata di jalur utama.
- **Sedang**: risiko bersyarat atau degradasi performa terukur.
- **Rendah**: kebersihan kode, saran.

## 5. Format output: `AUDIT.md`
```md
# Audit <nama repo> — <tanggal>
## Ringkasan
Skor risiko singkat, 3-5 temuan terpenting, cakupan, dan yang tidak dicek.
## Temuan
| ID | Tingkat | Keyakinan | Lokasi | Ringkas |
## Detail temuan
### F-01 <judul>
Lokasi, bukti, dampak, cara memperbaiki.
## Daftar tugas (urut prioritas)
### T-01 <judul> (menutup F-01)
- File: ...
- Perubahan: langkah konkret, satu tugas = satu perubahan yang bisa di-commit sendiri
- Selesai bila: kriteria yang bisa dicek (test/perintah/perilaku)
- Risiko: apa yang bisa rusak
```
Tugas ditulis mandiri: agent lain yang cuma membaca satu tugas harus bisa mengerjakannya. Tulis laporan dalam bahasa yang dipakai pengguna.
