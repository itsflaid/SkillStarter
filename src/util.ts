import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

export const MAX_FILES = 2000;
export const MAX_BYTES = 20 * 1024 * 1024; // 20MB per skill

export function home(): string {
  return process.env.SKILLSTARTER_HOME_DIR ?? os.homedir();
}

export function stateDir(): string {
  return process.env.SKILLSTARTER_HOME ?? path.join(home(), ".skillstarter");
}

export function expandHome(p: string): string {
  if (p === "~") return home();
  if (p.startsWith("~/")) return path.join(home(), p.slice(2));
  return p;
}

export function lexists(p: string): boolean {
  try {
    fs.lstatSync(p);
    return true;
  } catch {
    return false;
  }
}

const SKIP = new Set([".git", ".DS_Store", "node_modules"]);

/** Daftar file (relatif, posix, terurut). Symlink dilewati. */
export function listFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (rel: string) => {
    for (const d of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      if (SKIP.has(d.name) || d.isSymbolicLink()) continue;
      const r = rel ? `${rel}/${d.name}` : d.name;
      if (d.isDirectory()) walk(r);
      else if (d.isFile()) out.push(r);
    }
  };
  walk("");
  return out.sort();
}

export function fileMap(dir: string): Map<string, string> {
  const m = new Map<string, string>();
  for (const f of listFiles(dir)) {
    m.set(f, crypto.createHash("sha256").update(fs.readFileSync(path.join(dir, f))).digest("hex"));
  }
  return m;
}

export function hashDir(dir: string): string {
  const h = crypto.createHash("sha256");
  for (const [f, fh] of fileMap(dir)) h.update(`${f}:${fh}\n`);
  return `sha256-${h.digest("hex")}`;
}

export function assertWithinLimits(dir: string): string[] {
  const files = listFiles(dir);
  if (files.length > MAX_FILES) throw new Error(`Skill kebanyakan file (${files.length} > ${MAX_FILES}).`);
  let total = 0;
  for (const f of files) total += fs.statSync(path.join(dir, f)).size;
  if (total > MAX_BYTES) throw new Error(`Skill kegedean (${(total / 1048576).toFixed(1)}MB > 20MB). Salah path?`);
  return files;
}

/** Copy folder utuh (tanpa symlink), ditulis ke tmp dulu lalu di-rename. */
export function copyDir(src: string, dest: string): void {
  const files = assertWithinLimits(src);
  const tmp = `${dest}.skillstarter-tmp`;
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  for (const f of files) {
    const to = path.join(tmp, f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(src, f), to);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.rmSync(dest, { recursive: true, force: true });
  fs.renameSync(tmp, dest);
}

export function readJson<T>(file: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new Error(`Gagal baca ${file}: ${(e as Error).message}`);
  }
}

export function writeJson(file: string, data: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
}

export const uniq = <T>(a: T[]): T[] => [...new Set(a)];
