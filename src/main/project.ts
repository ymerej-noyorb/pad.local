import { existsSync, readFileSync } from "fs";
import { basename, join } from "path";
import { getLastDevCommand } from "./workspaces";
import type { ProjectInfo } from "../shared/types";

const DEV_SCRIPT_NAMES = ["dev", "start"];
const DEFAULT_PACKAGE_MANAGER = "npm";
const PACKAGE_MANAGERS_BY_LOCK_FILE = {
  "pnpm-lock.yaml": "pnpm",
  "yarn.lock": "yarn",
  "bun.lock": "bun",
  "bun.lockb": "bun"
} as const;

const IS_WINDOWS = process.platform === "win32";
const DEFAULT_PYTHON = IS_WINDOWS ? "python" : "python3";
const VIRTUAL_ENV_PYTHONS = [".venv", "venv"].map((folder) =>
  IS_WINDOWS ? `${folder}\\Scripts\\python.exe` : `${folder}/bin/python`
);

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

function findPackageCommand(folder: string): string | null {
  const scripts = readScripts(folder);
  const scriptName = DEV_SCRIPT_NAMES.find((name) => typeof scripts[name] === "string");
  if (!scriptName) return null;
  const lockFile = Object.entries(PACKAGE_MANAGERS_BY_LOCK_FILE).find(([name]) =>
    existsSync(join(folder, name))
  );
  return `${lockFile?.[1] ?? DEFAULT_PACKAGE_MANAGER} run ${scriptName}`;
}

// Only fixed text ends up in the command, never text taken from the project.
export function findDevCommand(folder: string): string | null {
  const hasFile = (name: string): boolean => existsSync(join(folder, name));

  // Before package.json, which these projects often have for their styles and scripts only.
  if (hasFile("manage.py")) {
    return `${VIRTUAL_ENV_PYTHONS.find(hasFile) ?? DEFAULT_PYTHON} manage.py runserver`;
  }
  if (hasFile("artisan")) return "php artisan serve";

  const packageCommand = findPackageCommand(folder);
  if (packageCommand) return packageCommand;

  if (hasFile("go.mod") && hasFile("main.go")) return "go run .";
  if (hasFile("Cargo.toml") && hasFile("src/main.rs")) return "cargo run";
  const composeFiles = ["compose.yaml", "compose.yml", "docker-compose.yaml", "docker-compose.yml"];
  if (composeFiles.some(hasFile)) return "docker compose up";
  return null;
}

export function describeProject(folder: string): ProjectInfo {
  return {
    name: basename(folder) || folder, // the root of a drive has no base name
    devCommand: getLastDevCommand(folder) ?? findDevCommand(folder)
  };
}
