import { execFile, spawn } from "child_process";
import { detectShells, findDetectedShell } from "./terminal/detect";
import type { AgentInfo, AgentType } from "../shared/types";

const DETECTION_TIMEOUT_MS = 5000;
const FOUND_MARKER = "padlocal-agent:";
const WINDOWS_EXECUTABLE_REGEX = /\.(exe|cmd|bat)$/i;

const TEXT = {
  notInstalled: (label: string) => `${label} is not installed`,
  noShell: "No shell found"
} as const;

interface AgentDefinition extends AgentInfo {
  command: string;
}

interface AgentLaunch {
  shell: string;
  shellArgs: string[];
  command: string;
}

const AGENT_DEFINITIONS: AgentDefinition[] = [
  { type: "claude", label: "Claude Code", command: "claude" },
  { type: "copilot", label: "GitHub Copilot", command: "copilot" },
  { type: "codex", label: "Codex", command: "codex" },
  { type: "cursor", label: "Cursor CLI", command: "cursor-agent" },
  { type: "antigravity", label: "Antigravity", command: "agy" },
  { type: "opencode", label: "OpenCode", command: "opencode" },
  { type: "pi", label: "Pi", command: "pi" },
  { type: "mistral", label: "Mistral Vibe", command: "vibe" },
  { type: "grok", label: "Grok", command: "grok" }
];

function findWindowsExecutable(command: string): Promise<string | null> {
  return new Promise((resolve) => {
    // "$PATH:" leaves out the current directory, which "where" searches by default.
    execFile(
      "where.exe",
      [`$PATH:${command}`],
      { timeout: DETECTION_TIMEOUT_MS, windowsHide: true },
      (_error, stdout) => {
        const paths = stdout.split(/\r?\n/).map((line) => line.trim());
        resolve(paths.find((path) => WINDOWS_EXECUTABLE_REGEX.test(path)) ?? null);
      }
    );
  });
}

function getUnixShell(): string | null {
  return (findDetectedShell(process.env.SHELL ?? "") ?? detectShells()[0])?.path ?? null;
}

// Desktop apps do not get the PATH set in shell profiles, where most agents add themselves.
// Asking the user's own shell finds them.
function detectUnixCommands(): Promise<Set<string>> {
  const shell = getUnixShell();
  if (!shell) return Promise.resolve(new Set());
  const script = AGENT_DEFINITIONS.map(
    ({ command }) => `command -v ${command} && echo ${FOUND_MARKER}${command}`
  ).join("; ");

  return new Promise((resolve) => {
    // Detached: an interactive shell would otherwise take over the terminal running "npm run dev".
    const child = spawn(shell, ["-ilc", script], {
      stdio: ["ignore", "pipe", "ignore"],
      detached: true,
      timeout: DETECTION_TIMEOUT_MS
    });
    let output = "";
    child.stdout.on("data", (data: Buffer) => (output += data.toString()));
    const finish = (): void => {
      const lines = output.split("\n").map((line) => line.trim());
      resolve(
        new Set(
          lines
            .filter((line) => line.startsWith(FOUND_MARKER))
            .map((line) => line.slice(FOUND_MARKER.length))
        )
      );
    };
    child.on("error", finish);
    child.on("exit", finish);
  });
}

async function detectWindowsCommands(): Promise<Set<string>> {
  const commands = AGENT_DEFINITIONS.map(({ command }) => command);
  const paths = await Promise.all(commands.map(findWindowsExecutable));
  return new Set(commands.filter((_command, index) => paths[index] !== null));
}

export async function detectAgents(): Promise<AgentInfo[]> {
  const commands = await (process.platform === "win32"
    ? detectWindowsCommands()
    : detectUnixCommands());
  return AGENT_DEFINITIONS.filter(({ command }) => commands.has(command)).map(
    ({ type, label }) => ({ type, label })
  );
}

export async function getAgentLaunch(type: AgentType): Promise<AgentLaunch> {
  const definition = AGENT_DEFINITIONS.find((agent) => agent.type === type);
  if (!definition) throw new Error(TEXT.notInstalled(String(type)));

  if (process.platform === "win32") {
    // The full path matters: cmd looks in the current folder first, so a project containing its
    // own "claude.cmd" would run it. PowerShell can refuse to run agents installed with npm.
    const executable = await findWindowsExecutable(definition.command);
    if (!executable) throw new Error(TEXT.notInstalled(definition.label));
    return { shell: process.env.COMSPEC ?? "cmd.exe", shellArgs: [], command: `"${executable}"` };
  }

  const shell = getUnixShell();
  if (!shell) throw new Error(TEXT.noShell);
  // A login shell, like the one used for detection.
  return { shell, shellArgs: ["-l"], command: definition.command };
}
