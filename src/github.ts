import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import * as tar from "tar";
import { MAX_BYTES, MAX_FILES, copyDir } from "./util.js";

const execFileAsync = promisify(execFile);
const MAX_DOWNLOAD = 200 * 1024 * 1024; // tarball repo penuh, batasnya longgar

function headers(extra: Record<string, string> = {}): Record<string, string> {
  const h: Record<string, string> = { "User-Agent": "skillstarter", ...extra };
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}

async function shaViaApi(owner: string, repo: string, ref: string): Promise<string> {
  const url = `https://api.github.com/repos/${owner}/${repo}/commits/${encodeURIComponent(ref)}`;
  const res = await fetch(url, { headers: headers({ Accept: "application/vnd.github.sha" }) });
  if (!res.ok) {
    const hint = res.status === 403 || res.status === 429 ? " (rate limit API; set GITHUB_TOKEN)" : res.status === 404 ? " (repo/ref nggak ada, atau private)" : "";
    throw new Error(`API HTTP ${res.status}${hint}`);
  }
  const sha = (await res.text()).trim();
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error("respons SHA aneh");
  return sha;
}

/** Tanpa API (nggak kena rate limit 60/jam): pakai `git ls-remote`. Nggak bisa buat SHA pendek. */
async function shaViaGit(owner: string, repo: string, ref: string): Promise<string> {
  const patterns = ref === "HEAD" ? ["HEAD"] : [`refs/heads/${ref}`, `refs/tags/${ref}`, `refs/tags/${ref}^{}`];
  const { stdout } = await execFileAsync("git", ["ls-remote", `https://github.com/${owner}/${repo}.git`, ...patterns], {
    timeout: 20_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  });
  const rows = stdout.trim().split("\n").filter(Boolean).map((l) => l.split("\t") as [string, string]);
  const pick = rows.find(([, n]) => n.endsWith("^{}")) ?? rows.find(([, n]) => n.startsWith("refs/heads/")) ?? rows[0];
  if (!pick || !/^[0-9a-f]{40}$/.test(pick[0])) throw new Error("ref nggak ketemu via git");
  return pick[0];
}

/** Ubah ref (branch/tag/sha pendek/HEAD) jadi full commit SHA. */
export async function resolveSha(owner: string, repo: string, ref = "HEAD"): Promise<string> {
  if (/^[0-9a-f]{40}$/i.test(ref)) return ref.toLowerCase();
  const canGit = !/^[0-9a-f]{7,39}$/i.test(ref);
  const order: Array<"api" | "git"> = process.env.GITHUB_TOKEN ? ["api", "git"] : ["git", "api"];
  const errs: string[] = [];
  for (const m of order) {
    if (m === "git" && !canGit) continue;
    try {
      return m === "api" ? await shaViaApi(owner, repo, ref) : await shaViaGit(owner, repo, ref);
    } catch (e) {
      errs.push(`${m}: ${(e as Error).message}`);
    }
  }
  throw new Error(`Gagal resolve ${owner}/${repo}@${ref} — ${errs.join(" | ")}`);
}

export async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, { headers: headers() });
  if (!res.ok) throw new Error(`HTTP ${res.status} dari ${url}`);
  return res.text();
}

/**
 * Download tarball di commit `sha`, ambil cuma folder `subpath`, taruh di `dest`.
 * Symlink/hardlink dibuang, jumlah file & ukuran dibatasi. Nggak ada yang dieksekusi.
 */
export async function fetchGithubDir(owner: string, repo: string, sha: string, subpath: string, dest: string): Promise<void> {
  const res = await fetch(`https://codeload.github.com/${owner}/${repo}/tar.gz/${sha}`, { headers: headers() });
  if (!res.ok || !res.body) throw new Error(`Gagal download ${owner}/${repo}@${sha.slice(0, 7)}: HTTP ${res.status}`);
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > MAX_DOWNLOAD) throw new Error(`Tarball ${owner}/${repo} kegedean (${(len / 1048576).toFixed(0)}MB).`);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "skillstarter-"));
  try {
    let files = 0;
    let bytes = 0;
    let overflow = false;
    const prefix = subpath ? `${subpath}/` : "";
    await pipeline(
      Readable.fromWeb(res.body as never),
      tar.x({
        cwd: tmp,
        strip: 1,
        filter: (p, entry) => {
          const type = (entry as { type?: string }).type;
          if (type !== "File" && type !== "Directory") return false; // buang symlink, hardlink, dll
          const rel = p.split("/").slice(1).join("/");
          if (subpath && rel !== subpath && !rel.startsWith(prefix)) return false;
          if (type === "File") {
            files++;
            bytes += (entry as { size?: number }).size ?? 0;
            if (files > MAX_FILES || bytes > MAX_BYTES) {
              overflow = true;
              return false;
            }
          }
          return true;
        },
      }),
    );
    if (overflow) throw new Error(`Folder ${subpath || "/"} di ${owner}/${repo} kegedean atau kebanyakan file (batas 20MB / 2000 file).`);
    const src = path.join(tmp, subpath);
    if (!fs.existsSync(src) || !fs.statSync(src).isDirectory()) {
      throw new Error(`Path "${subpath}" nggak ada di ${owner}/${repo}@${sha.slice(0, 7)}`);
    }
    copyDir(src, dest);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
