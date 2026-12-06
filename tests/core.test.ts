import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseAgents, targetDirs } from "../src/agents.js";
import { cmdAdd, cmdRemove, cmdSync } from "../src/commands.js";
import { Catalog, loadRegistry, resolvePreset } from "../src/registry.js";
import { RegistrySchema } from "../src/schema.js";
import { deriveId, normalizeSource, parseSource, sourceKey } from "../src/source.js";
import { hashDir } from "../src/util.js";

const EXAMPLE = path.resolve(__dirname, "fixtures/registry");
let tmp: string;
let proj: string;
const cwd = process.cwd();

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ss-test-"));
  proj = path.join(tmp, "proj");
  fs.mkdirSync(proj);
  process.env.SKILLSTARTER_HOME = path.join(tmp, "state");
  process.env.SKILLSTARTER_HOME_DIR = path.join(tmp, "home");
  fs.mkdirSync(process.env.SKILLSTARTER_HOME, { recursive: true });
  fs.writeFileSync(path.join(process.env.SKILLSTARTER_HOME, "config.json"), JSON.stringify({ registries: [{ name: "ex", source: EXAMPLE }] }));
  process.chdir(proj);
  process.exitCode = 0;
});
afterEach(() => {
  process.chdir(cwd);
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exitCode = 0;
});

describe("source", () => {
  it("parse github + ref", () => {
    expect(parseSource("github:o/r/skills/x@abc1234")).toEqual({ type: "github", owner: "o", repo: "r", path: "skills/x", ref: "abc1234" });
  });
  it("tolak path traversal & format ngaco", () => {
    expect(() => parseSource("github:o/r/../x")).toThrow();
    expect(() => parseSource("ftp://x")).toThrow();
    expect(() => parseSource("github:solo")).toThrow();
  });
  it("sourceKey abaikan ref, deriveId & normalize", () => {
    expect(sourceKey("github:o/r/x@abc1234")).toBe(sourceKey("github:o/r/x"));
    expect(deriveId("github:o/r/skills/foo")).toBe("foo");
    expect(normalizeSource("o/r/skills/foo")).toBe("github:o/r/skills/foo");
    expect(normalizeSource("./x")).toBe("local:./x");
  });
});

describe("agents", () => {
  it("gabung folder duplikat & dukung dir:", () => {
    expect(targetDirs(["codex", "agents", "claude-code", "dir:.cursor/skills"], false)).toEqual([".agents/skills", ".claude/skills", ".cursor/skills"]);
    expect(targetDirs(["opencode"], true)).toEqual([".config/opencode/skills"]);
  });
  it("tolak agent/dir aneh", () => {
    expect(() => parseAgents("nope")).toThrow();
    expect(() => parseAgents("dir:../x")).toThrow();
    expect(() => parseAgents("dir:/abs")).toThrow();
  });
});

describe("registry + preset", () => {
  it("preset singkat (array) & extends ter-resolve, dedupe", async () => {
    const reg = await loadRegistry("ex", EXAMPLE);
    const cat = new Catalog([reg]);
    const { skills, notes } = resolvePreset(cat, cat.findPresets("sveltekit-full")[0]);
    expect(skills.map((s) => s.id).sort()).toEqual(["anti-slop-secure-web", "conventional-commits"]);
    expect(notes).toHaveLength(1);
    expect(skills[0].source.startsWith("local:")).toBe(true);
  });
  it("deteksi siklus", async () => {
    const reg = await loadRegistry("ex", EXAMPLE);
    reg.data = RegistrySchema.parse({ skills: {}, presets: { a: { extends: ["b"] }, b: { extends: ["a"] } } });
    const cat = new Catalog([reg]);
    expect(() => resolvePreset(cat, cat.findPresets("a")[0])).toThrow(/Siklus/);
  });
  it("preset array singkat valid", () => {
    const r = RegistrySchema.parse({ presets: { p: ["x", "y"] } });
    expect((r.presets.p as { skills: string[] }).skills).toEqual(["x", "y"]);
  });
});

describe("install flow (registry local)", () => {
  const read = (...p: string[]) => fs.readFileSync(path.join(proj, ...p), "utf8");
  const exists = (...p: string[]) => fs.existsSync(path.join(proj, ...p));

  it("use preset → copy folder utuh (termasuk references/) ke tiap agent, tulis lock + AGENTS.md", async () => {
    await cmdAdd(["sveltekit-full"], { agent: "claude-code,opencode", preset: true });
    expect(exists(".claude/skills/anti-slop-secure-web/references/checklist.md")).toBe(true);
    expect(exists(".opencode/skills/conventional-commits/SKILL.md")).toBe(true);
    const lock = JSON.parse(read("skills.lock.json"));
    expect(lock.skills["conventional-commits"].via).toEqual(["preset:ex/sveltekit-full"]);
    expect(lock.skills["conventional-commits"].hash).toMatch(/^sha256-/);
    expect(read("AGENTS.md")).toContain("skillstarter:start");
  });

  it("remove cuma ngapus yang tercatat; skill buatan tangan aman", async () => {
    fs.mkdirSync(path.join(proj, ".claude/skills/punya-gue"), { recursive: true });
    fs.writeFileSync(path.join(proj, ".claude/skills/punya-gue/SKILL.md"), "mine");
    await cmdAdd(["conventional-commits"], { agent: "claude-code" });
    await cmdRemove(["conventional-commits"], {});
    expect(exists(".claude/skills/conventional-commits")).toBe(false);
    expect(read(".claude/skills/punya-gue/SKILL.md")).toBe("mine");
    expect(JSON.parse(read("skills.lock.json")).skills).toEqual({});
  });

  it("remove nolak kalau udah dimodif manual, kecuali --force", async () => {
    await cmdAdd(["conventional-commits"], { agent: "claude-code" });
    fs.appendFileSync(path.join(proj, ".claude/skills/conventional-commits/SKILL.md"), "\nedit");
    await cmdRemove(["conventional-commits"], {});
    expect(exists(".claude/skills/conventional-commits")).toBe(true);
    expect(process.exitCode).toBe(1);
    process.exitCode = 0;
    await cmdRemove(["conventional-commits"], { force: true });
    expect(exists(".claude/skills/conventional-commits")).toBe(false);
  });

  it("nggak nimpa folder yang bukan hasil skillstarter", async () => {
    fs.mkdirSync(path.join(proj, ".claude/skills/conventional-commits"), { recursive: true });
    fs.writeFileSync(path.join(proj, ".claude/skills/conventional-commits/SKILL.md"), "tangan");
    await cmdAdd(["conventional-commits"], { agent: "claude-code" });
    expect(read(".claude/skills/conventional-commits/SKILL.md")).toBe("tangan");
    expect(process.exitCode).toBe(1);
  });

  it("sync mulihin folder yang hilang & idempotent", async () => {
    await cmdAdd(["conventional-commits"], { agent: "claude-code" });
    const before = hashDir(path.join(proj, ".claude/skills/conventional-commits"));
    fs.rmSync(path.join(proj, ".claude/skills"), { recursive: true });
    await cmdSync({});
    expect(hashDir(path.join(proj, ".claude/skills/conventional-commits"))).toBe(before);
  });

  it("hapus preset: skill yang masih dipakai manual tetap ada", async () => {
    await cmdAdd(["web-secure"], { agent: "claude-code", preset: true });
    await cmdAdd(["anti-slop-secure-web"], {});
    await cmdRemove(["web-secure"], {});
    expect(exists(".claude/skills/anti-slop-secure-web/SKILL.md")).toBe(true);
    expect(JSON.parse(read("skills.lock.json")).skills["anti-slop-secure-web"].via).toEqual(["manual"]);
  });

  it("ganti agent: folder lama yang tercatat dibersihin, agent baru ikut keisi", async () => {
    await cmdAdd(["conventional-commits"], { agent: "claude-code" });
    await cmdAdd(["anti-slop-secure-web"], { agent: "opencode" });
    expect(exists(".opencode/skills/conventional-commits/SKILL.md")).toBe(true);
    expect(exists(".claude/skills/anti-slop-secure-web/SKILL.md")).toBe(true);
  });
});
