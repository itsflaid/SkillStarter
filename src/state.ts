import path from "node:path";
import { LockSchema, ManifestSchema, type Lock, type Manifest } from "./schema.js";
import { home, readJson, stateDir, writeJson } from "./util.js";

export interface Scope {
  global: boolean;
  /** root tempat folder skill agent berada (cwd atau home) */
  root: string;
  manifestPath: string;
  lockPath: string;
}

export function getScope(global: boolean, cwd = process.cwd()): Scope {
  if (global) {
    return {
      global,
      root: home(),
      manifestPath: path.join(stateDir(), "global.skills.json"),
      lockPath: path.join(stateDir(), "global.skills.lock.json"),
    };
  }
  return { global, root: cwd, manifestPath: path.join(cwd, "skills.json"), lockPath: path.join(cwd, "skills.lock.json") };
}

export function readManifest(scope: Scope): Manifest | null {
  const raw = readJson<unknown>(scope.manifestPath);
  if (raw === null) return null;
  const r = ManifestSchema.safeParse(raw);
  if (!r.success) throw new Error(`${scope.manifestPath} nggak valid: ${r.error.issues.map((i) => i.message).join("; ")}`);
  return r.data;
}

export function writeManifest(scope: Scope, m: Manifest): void {
  writeJson(scope.manifestPath, m);
}

export function readLock(scope: Scope): Lock {
  const r = LockSchema.safeParse(readJson<unknown>(scope.lockPath) ?? {});
  if (!r.success) throw new Error(`${scope.lockPath} nggak valid: ${r.error.issues.map((i) => i.message).join("; ")}`);
  return r.data;
}

export function writeLock(scope: Scope, l: Lock): void {
  const sorted = Object.fromEntries(Object.entries(l.skills).sort(([a], [b]) => a.localeCompare(b)));
  writeJson(scope.lockPath, { ...l, skills: sorted });
}

