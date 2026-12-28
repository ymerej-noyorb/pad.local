import { existsSync, readFileSync } from "fs";
import { join, basename } from "path";
import type { ShellInfo } from "../../shared/types";

const TEXT = {
  noShell: "No shell found"
} as const;

const WINDOWS_SHELL_CANDIDATES: Array<{ path: string; label: string }> = [
  {
    path: join(process.env.PROGRAMFILES ?? "C:\\Program Files", "PowerShell", "7", "pwsh.exe"),
    label: "PowerShell 7"
  },
  {
    path: join(
      process.env.SYSTEMROOT ?? "C:\\Windows",
      "System32",
      "WindowsPowerShell",
      "v1.0",
      "powershell.exe"
    ),
    label: "Windows PowerShell"
  },
  { path: join(process.env.SYSTEMROOT ?? "C:\\Windows", "System32", "cmd.exe"), label: "CMD" },
  {
    path: "C:\\Program Files\\Git\\bin\\bash.exe",
    label: "Git Bash"
  }
];

function detectWindowsShells(): ShellInfo[] {
  return WINDOWS_SHELL_CANDIDATES.flatMap(({ path, label }) => {
    if (!existsSync(path)) return [];
    return [{ path, label }];
  });
}

function detectUnixShells(): ShellInfo[] {
  const ETC_SHELLS = "/etc/shells";
  if (!existsSync(ETC_SHELLS)) return [];

  const contents = readFileSync(ETC_SHELLS, "utf-8");
  return contents
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("/") && existsSync(line))
    .map((path) => ({ path, label: basename(path) }));
}

export function detectShells(): ShellInfo[] {
  if (process.platform === "win32") return detectWindowsShells();
  return detectUnixShells();
}

// Windows paths are case-insensitive, so a saved path may differ in case from the detected one.
function normalizeShellPath(path: string): string {
  return process.platform === "win32" ? path.toLowerCase() : path;
}

export function findDetectedShell(shellPath: string): ShellInfo | undefined {
  const normalizedPath = normalizeShellPath(shellPath);
  return detectShells().find(({ path }) => normalizeShellPath(path) === normalizedPath);
}

export interface CommandShell {
  shell: string;
  shellArgs: string[];
}

export function getUnixShell(): string | null {
  return (findDetectedShell(process.env.SHELL ?? "") ?? detectShells()[0])?.path ?? null;
}

// The shell in which pad.local types a command itself.
export function getCommandShell(): CommandShell {
  if (process.platform === "win32") {
    return { shell: process.env.COMSPEC ?? "cmd.exe", shellArgs: [] };
  }
  const shell = getUnixShell();
  if (!shell) throw new Error(TEXT.noShell);
  // A login shell reads the profiles in which agents and Node.js add themselves to the PATH.
  return { shell, shellArgs: ["-l"] };
}
