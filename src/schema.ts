import { z } from "zod";

export const idRe = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

const PresetObject = z.object({
  description: z.string().optional(),
  extends: z.array(z.string()).default([]),
  skills: z.array(z.string()).default([]),
  detect: z.object({ deps: z.array(z.string()).default([]) }).optional(),
  agentsMd: z.string().optional(),
});
export type Preset = z.infer<typeof PresetObject>;

// Preset boleh ditulis singkat: ["skill-a", "skill-b"]
const PresetSchema = z.union([
  PresetObject,
  z.array(z.string()).transform((skills): Preset => ({ extends: [], skills })),
]);

const RegistrySkillSchema = z.object({
  source: z.string(),
  description: z.string().optional(),
  tags: z.array(z.string()).default([]),
  license: z.string().optional(),
  category: z.string().optional(),
});
export type RegistrySkill = z.infer<typeof RegistrySkillSchema>;

export const RegistrySchema = z.object({
  version: z.literal(1).optional(),
  skills: z.record(z.string().regex(idRe), RegistrySkillSchema).default({}),
  presets: z.record(z.string().regex(idRe), PresetSchema).default({}),
});
export type Registry = z.infer<typeof RegistrySchema>;

export const ManifestSchema = z.object({
  agents: z.array(z.string()).min(1),
  presets: z.array(z.string()).default([]),
  skills: z.array(z.string()).default([]),
});
export type Manifest = z.infer<typeof ManifestSchema>;

export const LockEntrySchema = z.object({
  source: z.string(),
  sha: z.string().optional(),
  hash: z.string().optional(),
  link: z.boolean().optional(),
  via: z.array(z.string()),
  installedTo: z.array(z.string()),
});
export type LockEntry = z.infer<typeof LockEntrySchema>;

export const LockSchema = z.object({
  version: z.literal(1).default(1),
  notes: z.record(z.string(), z.string()).default({}),
  skills: z.record(z.string(), LockEntrySchema).default({}),
});
export type Lock = z.infer<typeof LockSchema>;

export const ConfigSchema = z.object({
  registries: z
    .array(z.object({ name: z.string().regex(idRe), source: z.string() }))
    .default([{ name: "flaid", source: "github:itsflaid/SkillStarter/registry" }]),
  agentDirs: z
    .record(z.string(), z.object({ project: z.string(), global: z.string() }))
    .default({}),
});
export type Config = z.infer<typeof ConfigSchema>;
