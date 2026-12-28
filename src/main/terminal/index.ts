import { spawn } from "node-pty";
import type { IPty } from "node-pty";
import { BrowserWindow } from "electron";
import { existsSync } from "fs";
import { getActiveWorkspaceFolder } from "../workspaces";
import { createServerUrlDetector } from "./serverUrl";
import { loadTerminalCwds, saveTerminalCwds } from "./state";
import type { TerminalOutput } from "../../shared/types";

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
  serverUrl: string | null;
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

function getStartFolder(id: string, hasCommand: boolean): string {
  const lastFolder = getCwds()[id];
  // A command belongs to the project, wherever the user went afterwards in that terminal.
  if (lastFolder && !hasCommand) return lastFolder;
  const workspaceFolder = getActiveWorkspaceFolder();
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
  cols: number;
  rows: number;
}

// Returns what the terminal already printed if it is running.
export function spawnTerminal(
  id: string,
  { shell, shellArgs = [], command, detectServerUrl, cols, rows }: TerminalOptions
): TerminalOutput {
  const runningSession = sessions.get(id);
  if (runningSession) return runningSession.history;

  const cwd = getStartFolder(id, command !== undefined);

  let pty: IPty;
  try {
    pty = spawn(shell, shellArgs, {
      name: "xterm-color",
      cols: cols || DEFAULT_COLS,
      rows: rows || DEFAULT_ROWS,
      cwd,
      env: process.env as Record<string, string>
    });
  } catch (error) {
    console.error(
      `[terminal:${id}] Failed to spawn shell "${shell}":`,
      error instanceof Error ? error.message : String(error)
    );
    throw error; // shown in the terminal panel
  }

  const history: TerminalOutput = { data: "", end: 0 };
  const session: TerminalSession = { pty, history, serverUrl: null };
  const readServerUrl = createServerUrlDetector((url) => {
    session.serverUrl = url;
    BrowserWindow.getAllWindows().forEach((window) => {
      window.webContents.send("terminal:serverUrl", id, url);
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

export function getServerUrl(id: string): string | null {
  return sessions.get(id)?.serverUrl ?? null;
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
