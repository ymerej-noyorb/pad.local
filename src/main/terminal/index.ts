import { spawn } from "node-pty";
import type { IPty } from "node-pty";
import { BrowserWindow } from "electron";
import { existsSync } from "fs";
import { getActiveWorkspaceFolder } from "../workspaces";
import { findFreePort, isPortListening } from "../ports";
import { createServerUrlDetector } from "./serverUrl";
import { loadTerminalCwds, saveTerminalCwds } from "./state";
import type { ServerAddress, TerminalOutput } from "../../shared/types";

const DEFAULT_COLS = 80;
const DEFAULT_ROWS = 24;
const CWD_SAVE_DEBOUNCE_MS = 1000;
const HISTORY_MAX_CHARS = 200_000;

const TEXT = {
  folderNotFound: (folder: string) => `Workspace folder not found: ${folder}`
} as const;

// OSC 7 sequences emitted by zsh and fish on every directory change:
// ESC ] 7 ; file://hostname/path BEL   or   ESC ] 7 ; file://hostname/path ESC \
// eslint-disable-next-line no-control-regex
const OSC7_REGEX = /\x1b\]7;([^\x07\x1b]+)(?:\x07|\x1b\\)/g;

interface TerminalSession {
  pty: IPty;
  // Replayed when the panel is mounted again, for example after a workspace switch.
  history: TerminalOutput;
  server: ServerAddress | null;
}

const sessions = new Map<string, TerminalSession>();
// Loaded on first use, not at module init: index.ts may still have to set the userData path.
let cwdCache: Record<string, string> | null = null;
let cwdSaveTimer: ReturnType<typeof setTimeout> | undefined;

function getCwds(): Record<string, string> {
  cwdCache ??= loadTerminalCwds();
  return cwdCache;
}

export function resetTerminalCwds(): void {
  clearTimeout(cwdSaveTimer);
  cwdCache = null;
}

function parseCwdFromOsc7(uri: string): string | null {
  try {
    const url = new URL(uri);
    if (url.protocol !== "file:") return null;
    let path = decodeURIComponent(url.pathname);
    // Windows: file:///C:/path → pathname is /C:/path — strip leading slash
    if (process.platform === "win32" && /^\/[A-Za-z]:/.test(path)) {
      path = path.slice(1);
    }
    return path;
  } catch {
    return null;
  }
}

function trackCwd(id: string, data: string): void {
  OSC7_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = OSC7_REGEX.exec(data)) !== null) {
    const cwd = parseCwdFromOsc7(match[1]);
    if (cwd) {
      getCwds()[id] = cwd;
      clearTimeout(cwdSaveTimer);
      cwdSaveTimer = setTimeout(() => saveTerminalCwds(getCwds()), CWD_SAVE_DEBOUNCE_MS);
    }
  }
}

function appendToHistory(history: TerminalOutput, data: string): void {
  history.data += data;
  history.end += data.length;
  // Trimmed only once it has doubled, to avoid copying the whole text on every output.
  if (history.data.length > 2 * HISTORY_MAX_CHARS) {
    const recent = history.data.slice(-HISTORY_MAX_CHARS);
    // Start on a new line rather than in the middle of an escape sequence.
    history.data = recent.slice(recent.indexOf("\n") + 1);
  }
}

function getStartFolder(id: string, hasCommand: boolean, workspaceFolder?: string): string {
  const lastFolder = getCwds()[id];
  // A command belongs to the project, wherever the user went afterwards in that terminal.
  if (lastFolder && !hasCommand) return lastFolder;
  if (workspaceFolder) {
    if (!existsSync(workspaceFolder)) throw new Error(TEXT.folderNotFound(workspaceFolder));
    return workspaceFolder;
  }
  return process.env.HOME ?? process.env.USERPROFILE ?? process.cwd();
}

interface TerminalOptions {
  shell: string;
  shellArgs?: string[];
  // Typed into the shell once it starts, so that the shell remains when the command ends.
  command?: string;
  // Reports the address of the server that the command starts.
  detectServerUrl?: boolean;
  // Defaults to the folder of the active workspace.
  workspaceFolder?: string;
  // Ports of the other projects that are running.
  usedPorts?: number[];
  // Suggested to the command with the PORT variable.
  port?: number | null;
  cols: number;
  rows: number;
}

// Returns what the terminal already printed if it is running.
export function spawnTerminal(
  id: string,
  {
    shell,
    shellArgs = [],
    command,
    detectServerUrl,
    workspaceFolder = getActiveWorkspaceFolder(),
    usedPorts = [],
    port,
    cols,
    rows
  }: TerminalOptions
): TerminalOutput {
  const runningSession = sessions.get(id);
  if (runningSession) return runningSession.history;

  const cwd = getStartFolder(id, command !== undefined, workspaceFolder);

  let pty: IPty;
  try {
    pty = spawn(shell, shellArgs, {
      name: "xterm-color",
      cols: cols || DEFAULT_COLS,
      rows: rows || DEFAULT_ROWS,
      cwd,
      env: { ...process.env, ...(port && { PORT: String(port) }) } as Record<string, string>
    });
  } catch (error) {
    console.error(
      `[terminal:${id}] Failed to spawn shell "${shell}":`,
      error instanceof Error ? error.message : String(error)
    );
    throw error; // shown in the terminal panel
  }

  const history: TerminalOutput = { data: "", end: 0 };
  const session: TerminalSession = { pty, history, server: null };
  const readServerUrl = createServerUrlDetector((url) => {
    const server = { url, isPortShared: usedPorts.includes(getPort(url)) };
    session.server = server;
    BrowserWindow.getAllWindows().forEach((window) => {
      window.webContents.send("terminal:server", id, server);
    });
  });

  pty.onData((data) => {
    trackCwd(id, data);
    appendToHistory(history, data);
    if (detectServerUrl) readServerUrl(data);
    BrowserWindow.getAllWindows().forEach((window) => {
      window.webContents.send("terminal:data", { id, data, end: history.end });
    });
  });

  pty.onExit(() => {
    sessions.delete(id);
  });

  sessions.set(id, session);
  if (command) pty.write(`${command}\r`);
  return history;
}

export function getServer(id: string): ServerAddress | null {
  return sessions.get(id)?.server ?? null;
}

function getPort(url: string): number {
  return Number(new URL(url).port);
}

// Servers keep running after a workspace switch. Two of them can listen on the same port, one on
// IPv4 and the other on IPv6, and "localhost" then shows only one: a new server gets a free port.
export async function spawnDevServer(
  id: string,
  options: Omit<TerminalOptions, "detectServerUrl" | "usedPorts" | "port">
): Promise<TerminalOutput> {
  const knownPorts = [...sessions]
    .filter(([sessionId]) => sessionId !== id)
    .flatMap(([, { server }]) => (server ? [getPort(server.url)] : []));
  const areListening = await Promise.all(knownPorts.map(isPortListening));
  const usedPorts = knownPorts.filter((_port, index) => areListening[index]);
  const port = usedPorts.length > 0 ? await findFreePort(Math.max(...usedPorts) + 1) : null;
  return spawnTerminal(id, { ...options, detectServerUrl: true, usedPorts, port });
}

export function writeTerminal(id: string, data: string): void {
  sessions.get(id)?.pty.write(data);
}

export function resizeTerminal(id: string, cols: number, rows: number): void {
  sessions.get(id)?.pty.resize(cols, rows);
}

export function killAllTerminals(): void {
  sessions.forEach(({ pty }) => pty.kill());
  sessions.clear();
}
