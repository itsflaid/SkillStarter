import path from "node:path";
import { ConfigSchema, type Config } from "./schema.js";
import { readJson, stateDir, writeJson } from "./util.js";

export const configPath = () => path.join(stateDir(), "config.json");

export function loadConfig(): Config {
  return ConfigSchema.parse(readJson(configPath()) ?? {});
}

export function saveConfig(c: Config): void {
  writeJson(configPath(), c);
}
