import fs from "node:fs";
import path from "node:path";
import type { Catalog, PresetHit } from "./registry.js";

export function readDeps(cwd: string): Set<string> {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(cwd, "package.json"), "utf8")) as Record<string, Record<string, string> | undefined>;
    return new Set(["dependencies", "devDependencies", "peerDependencies"].flatMap((k) => Object.keys(pkg[k] ?? {})));
  } catch {
    return new Set();
  }
}

/** Preset yang semua `detect.deps`-nya ada di package.json. */
export function detectPresets(catalog: Catalog, cwd: string): PresetHit[] {
  const deps = readDeps(cwd);
  if (deps.size === 0) return [];
  return catalog.allPresets().filter((h) => {
    const want = h.preset.detect?.deps ?? [];
    return want.length > 0 && want.every((d) => deps.has(d));
  });
}
