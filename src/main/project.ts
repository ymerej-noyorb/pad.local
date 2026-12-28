import { existsSync, readFileSync } from "fs";
import { basename, join } from "path";
import type { ProjectInfo } from "../shared/types";

const DEV_SCRIPT_NAMES = ["dev", "start"];
const DEFAULT_PACKAGE_MANAGER = "npm";
const PACKAGE_MANAGERS_BY_LOCK_FILE = {
  "pnpm-lock.yaml": "pnpm",
  "yarn.lock": "yarn",
  "bun.lock": "bun",
  "bun.lockb": "bun"
} as const;

function readScripts(folder: string): Record<string, unknown> {
  try {
    const packageJson = JSON.parse(readFileSync(join(folder, "package.json"), "utf-8")) as {
      scripts?: Record<string, unknown>;
    } | null;
    return packageJson?.scripts ?? {};
  } catch {
    return {}; // no package.json, or not a valid one
  }
}

// Only fixed script names end up in the command, never text taken from the project.
export function findDevCommand(folder: string): string | null {
  const scripts = readScripts(folder);
  const scriptName = DEV_SCRIPT_NAMES.find((name) => typeof scripts[name] === "string");
  if (!scriptName) return null;
  const lockFile = Object.entries(PACKAGE_MANAGERS_BY_LOCK_FILE).find(([name]) =>
    existsSync(join(folder, name))
  );
  return `${lockFile?.[1] ?? DEFAULT_PACKAGE_MANAGER} run ${scriptName}`;
}

export function describeProject(folder: string): ProjectInfo {
  // The root of a drive has no base name.
  return { name: basename(folder) || folder, devCommand: findDevCommand(folder) };
}
