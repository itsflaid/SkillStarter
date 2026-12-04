import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fetchGithubDir, resolveSha } from "./github.js";
import type { Lock, LockEntry } from "./schema.js";
import { parseSource, sourceKey } from "./source.js";
import type { Scope } from "./state.js";
import { copyDir, hashDir, lexists, uniq } from "./util.js";

export interface Prepared {
  dir: string;
  sha?: string;
  cleanup: () => void;
}

export interface Plan {
  id: string;
  source: string;
  via: string[];
  link?: boolean;
  /** true = pakai SHA dari lockfile (sync), false = resolve ulang */
  useLocked?: boolean;
  sha?: string;
  prepared?: Prepared;
}

export interface Ctx {
  scope: Scope;
  /** folder skill agent, relatif ke scope.root */
  targets: string[];
  lock: Lock;
  force: boolean;
}

export type Result =
  | { status: "installed" | "updated" | "unchanged"; id: string }
  | { status: "skipped"; id: string; reason: string };

export function assertSkillDir(dir: string): void {
  if (!fs.existsSync(path.join(dir, "SKILL.md"))) {
    throw new Error(`Folder ${dir} nggak punya SKILL.md — bukan skill.`);
  }
}

/** Siapin isi skill di folder sementara (github) atau tunjuk langsung (local). */
export async function prepare(source: string, sha?: string): Promise<Prepared> {
  const src = parseSource(source);
  if (src.type === "local") {
    if (!fs.existsSync(src.path)) throw new Error(`Folder local nggak ada: ${src.path}`);
    assertSkillDir(src.path);
    return { dir: src.path, cleanup: () => {} };
  }
  const resolved = sha ?? (await resolveSha(src.owner, src.repo, src.ref ?? "HEAD"));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "skillstarter-"));
  const out = path.join(tmp, "skill");
  try {
    await fetchGithubDir(src.owner, src.repo, resolved, src.path, out);
    assertSkillDir(out);
  } catch (e) {
    fs.rmSync(tmp, { recursive: true, force: true });
    throw e;
  }
  return { dir: out, sha: resolved, cleanup: () => fs.rmSync(tmp, { recursive: true, force: true }) };
}

function inside(root: string, abs: string): boolean {
  const rel = path.relative(root, abs);
  return !!rel && !rel.startsWith("..") && !path.isAbsolute(rel);
}

/** Hapus satu folder hasil install — cuma kalau tercatat di lock & belum dimodif. */
function removeTracked(scope: Scope, id: string, rel: string, entry: LockEntry, force: boolean): void {
  const abs = path.join(scope.root, rel);
  if (path.basename(rel) !== id || !inside(scope.root, abs)) throw new Error(`Path mencurigakan di lock: ${rel}`);
  if (!lexists(abs)) return;
  if (!entry.link && entry.hash && !force && hashDir(abs) !== entry.hash) {
    throw new Error(`${rel} udah dimodif manual. Pake --force kalau emang mau dihapus.`);
  }
  fs.rmSync(abs, { recursive: true, force: true }); // symlink cuma dilepas, target aman
}

export function uninstall(ctx: Ctx, id: string): void {
  const entry = ctx.lock.skills[id];
  if (!entry) return;
  for (const rel of entry.installedTo) removeTracked(ctx.scope, id, rel, entry, ctx.force);
  delete ctx.lock.skills[id];
}

export async function installOne(ctx: Ctx, plan: Plan): Promise<Result> {
  const { scope, lock, force } = ctx;
  const src = parseSource(plan.source);
  const prev = lock.skills[plan.id];
  const id = plan.id;

  if (prev && sourceKey(prev.source) !== sourceKey(plan.source)) {
    throw new Error(`Id "${id}" udah dipake source lain (${prev.source}). Hapus dulu atau ganti id.`);
  }
  if (plan.link && src.type !== "local") throw new Error("--link cuma buat source local:");

  const rels = ctx.targets.map((t) => path.posix.join(t, id));
  const via = uniq([...(prev?.via ?? []), ...plan.via]);

  // Proteksi: jangan timpa folder yang bukan hasil skillstarter / yang udah dimodif.
  for (const rel of rels) {
    const abs = path.join(scope.root, rel);
    if (!lexists(abs)) continue;
    if (!prev || !prev.installedTo.includes(rel)) {
      if (!force) return { status: "skipped", id, reason: `${rel} udah ada tapi bukan hasil skillstarter (pake --force buat timpa)` };
    } else if (!prev.link && prev.hash && !force && hashDir(abs) !== prev.hash) {
      return { status: "skipped", id, reason: `${rel} udah dimodif manual (pake --force buat timpa)` };
    }
  }

  // Jalur cepat: semuanya udah sesuai lock, nggak perlu download.
  if (plan.useLocked && prev && !plan.prepared && prev.installedTo.length === rels.length && rels.every((r) => prev.installedTo.includes(r))) {
    const ok = rels.every((rel) => {
      const abs = path.join(scope.root, rel);
      if (!lexists(abs)) return false;
      if (plan.link) return prev.link === true && fs.lstatSync(abs).isSymbolicLink();
      return !prev.link && !!prev.hash && hashDir(abs) === prev.hash;
    });
    if (ok) {
      lock.skills[id] = { ...prev, via };
      return { status: "unchanged", id };
    }
  }

  const existed = rels.some((rel) => lexists(path.join(scope.root, rel)));
  let prepared = plan.prepared;
  let sha: string | undefined;
  if (!prepared) {
    if (src.type === "github") {
      sha = plan.sha ?? (plan.useLocked ? prev?.sha : undefined) ?? (await resolveSha(src.owner, src.repo, src.ref ?? "HEAD"));
    }
    prepared = await prepare(plan.source, sha);
  }
  sha = prepared.sha ?? sha;

  try {
    const hash = plan.link ? undefined : hashDir(prepared.dir);
    for (const rel of rels) {
      const abs = path.join(scope.root, rel);
      if (plan.link) {
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.rmSync(abs, { recursive: true, force: true });
        fs.symlinkSync(prepared.dir, abs, "dir");
      } else {
        copyDir(prepared.dir, abs);
      }
    }
    // folder lama (misal agent dicopot dari daftar) dibersihin, tapi cuma yang tercatat
    if (prev) {
      for (const old of prev.installedTo.filter((r) => !rels.includes(r))) removeTracked(scope, id, old, prev, force);
    }
    lock.skills[id] = {
      source: plan.source,
      sha,
      hash,
      link: plan.link || undefined,
      via,
      installedTo: rels,
    };
    return { status: existed ? "updated" : "installed", id };
  } finally {
    prepared.cleanup();
  }
}
