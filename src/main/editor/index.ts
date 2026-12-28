import { spawn, execSync } from "child_process";
import type { ChildProcess } from "child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { homedir } from "os";
import http from "http";
import { connect } from "net";
import { BrowserWindow } from "electron";
import { EDITOR_FALLBACK_PORTS, EDITOR_PORTS } from "../constants";
import { getEditorBinary } from "./detect";
import type { EditorError, EditorType } from "../../shared/types";

const POLL_INTERVAL_MS = 500;
const PORT_CHECK_TIMEOUT_MS = 300;
const LOOPBACK_HOSTS = ["127.0.0.1", "::1"];

interface EditorSession {
  process: ChildProcess;
  port: number;
  ready: boolean;
  pollTimer: ReturnType<typeof setInterval> | null;
}

const sessions = new Map<EditorType, EditorSession>();
const errors = new Map<EditorType, EditorError>();
// Editors start one at a time so that two of them never pick the same port.
let launchQueue: Promise<void> = Promise.resolve();

function findDesktopSettingsPath(type: EditorType): string | null {
  const appNames: Record<EditorType, string> = {
    vscode: "Code",
    cursor: "Cursor",
    windsurf: "Windsurf",
    vscodium: "VSCodium"
  };
  const appName = appNames[type];

  if (process.platform === "win32") {
    const appData = process.env.APPDATA;
    return appData ? join(appData, appName, "User", "settings.json") : null;
  }
  if (process.platform === "darwin") {
    return join(homedir(), "Library", "Application Support", appName, "User", "settings.json");
  }
  return join(homedir(), ".config", appName, "User", "settings.json");
}

function syncDesktopSettings(type: EditorType): void {
  try {
    const desktopSettingsPath = findDesktopSettingsPath(type);
    if (!desktopSettingsPath || !existsSync(desktopSettingsPath)) return;

    const serverDataDir = getServerDataDir(type);
    if (!serverDataDir) return;

    const machineSettingsDir = join(serverDataDir, "data", "Machine");
    mkdirSync(machineSettingsDir, { recursive: true });
    writeFileSync(join(machineSettingsDir, "settings.json"), readFileSync(desktopSettingsPath));
  } catch {
    // Non-critical — serve-web will fall back to its own defaults.
  }
}

function getServerDataDir(type: EditorType): string | null {
  const dirs: Record<EditorType, string> = {
    vscode: join(homedir(), ".vscode"),
    cursor: join(homedir(), ".cursor"),
    windsurf: join(homedir(), ".windsurf"),
    vscodium: join(homedir(), ".vscodium")
  };
  const dir = dirs[type];
  return existsSync(dir) ? dir : null;
}

function buildServeWebArgs(type: EditorType, port: number): string[] {
  const args = [
    "serve-web",
    "--port",
    String(port),
    "--without-connection-token",
    "--accept-server-license-terms"
  ];

  const serverDataDir = getServerDataDir(type);
  if (serverDataDir) {
    args.push("--server-data-dir", serverDataDir);
  }

  return args;
}

// Connecting detects any listener, whatever address it is bound to. Windows is slow to report
// a closed port, hence the timeout: a local listener answers almost instantly.
function isListening(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host, port });
    const finish = (listening: boolean): void => {
      socket.destroy();
      resolve(listening);
    };
    socket.setTimeout(PORT_CHECK_TIMEOUT_MS, () => finish(false));
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
  });
}

async function findFreePort(type: EditorType): Promise<number | null> {
  const usedPorts = new Set([...sessions.values()].map((session) => session.port));
  for (const port of [EDITOR_PORTS[type], ...EDITOR_FALLBACK_PORTS]) {
    if (usedPorts.has(port)) continue;
    const listening = await Promise.all(LOOPBACK_HOSTS.map((host) => isListening(host, port)));
    if (!listening.includes(true)) return port;
  }
  return null;
}

function spawnProcess(binary: string, args: string[]): ChildProcess {
  if (process.platform === "win32") {
    return spawn("cmd.exe", ["/c", binary, ...args], { stdio: "ignore" });
  }
  // Own process group, so that stopEditor can also stop the server started by the CLI script.
  return spawn(binary, args, { stdio: "ignore", detached: true });
}

function stopPoll(session: EditorSession): void {
  if (session.pollTimer) {
    clearInterval(session.pollTimer);
    session.pollTimer = null;
  }
}

function broadcastReady(type: EditorType): void {
  BrowserWindow.getAllWindows().forEach((window) => {
    window.webContents.send("editor:ready", type);
  });
}

function broadcastError(type: EditorType, error: EditorError): void {
  errors.set(type, error);
  BrowserWindow.getAllWindows().forEach((window) => {
    window.webContents.send("editor:error", type, error);
  });
}

// Resolves once the port is known, not when the editor is ready.
export function startEditor(type: EditorType): Promise<void> {
  // A new panel is a new attempt.
  errors.delete(type);
  launchQueue = launchQueue.catch(() => undefined).then(() => launchEditor(type));
  return launchQueue;
}

async function launchEditor(type: EditorType): Promise<void> {
  if (sessions.has(type)) return;

  syncDesktopSettings(type);

  const binary = getEditorBinary(type);
  if (!binary) {
    broadcastError(type, "notFound");
    return;
  }

  const port = await findFreePort(type);
  if (port === null) {
    console.error(`[editor:${type}] No free port to start serve-web`);
    broadcastError(type, "startFailed");
    return;
  }

  const args = buildServeWebArgs(type, port);
  const editorProcess = spawnProcess(binary, args);

  const session: EditorSession = { process: editorProcess, port, ready: false, pollTimer: null };
  sessions.set(type, session);

  editorProcess.on("error", (error) => {
    stopPoll(session);
    console.error(`[editor:${type}] Failed to start serve-web:`, error.message);
    sessions.delete(type);
    broadcastError(type, "startFailed");
  });

  editorProcess.on("exit", (code) => {
    stopPoll(session);
    if (sessions.get(type) !== session) return; // stopped by stopEditor
    sessions.delete(type);
    if (session.ready) return;
    console.error(`[editor:${type}] serve-web stopped while starting, exit code ${code}`);
    broadcastError(type, "startFailed");
  });

  session.pollTimer = setInterval(() => {
    http
      .get(`http://localhost:${port}`, (response) => {
        response.resume();
        const current = sessions.get(type);
        if (!current || current.ready) return;
        stopPoll(current);
        current.ready = true;
        broadcastReady(type);
      })
      .on("error", () => {
        // Not ready yet — keep polling.
      });
  }, POLL_INTERVAL_MS);
}

export function getEditorReady(type: EditorType): boolean {
  return sessions.get(type)?.ready ?? false;
}

export function getEditorError(type: EditorType): EditorError | null {
  return errors.get(type) ?? null;
}

export function getEditorPort(type: EditorType): number {
  return sessions.get(type)?.port ?? EDITOR_PORTS[type];
}

export function stopEditor(type: EditorType): void {
  const session = sessions.get(type);
  if (!session) return;
  stopPoll(session);
  const { pid } = session.process;
  if (pid) {
    try {
      if (process.platform === "win32") {
        execSync(`taskkill /T /F /PID ${pid}`, { stdio: "ignore" });
      } else {
        process.kill(-pid); // negative: the whole process group
      }
    } catch {
      // Process already gone.
    }
  }
  sessions.delete(type);
}

export function stopAllEditors(): void {
  sessions.forEach((_session, type) => stopEditor(type));
}
