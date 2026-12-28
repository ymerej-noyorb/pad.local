import { app } from "electron";
import { join } from "path";
import { existsSync, readdirSync, readFileSync, renameSync } from "fs";
import { removeFile, writeFileAtomicSync } from "./atomicWrite";
import type { Workspace, WorkspacesState } from "../shared/types";

const TEXT = {
  defaultName: "Default",
  recoveredName: "Recovered workspace"
} as const;

const DEFAULT_WORKSPACE_ID = "default";
const WORKSPACE_ID_PATTERN =
  /^(default|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const DEV_COMMAND_MAX_LENGTH = 1000;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTER_REGEX = /[\x00-\x1f\x7f]/;
const SCENE_FILE_PREFIX = "scene-";
const SCENE_FILE_SUFFIX = ".json";

const DEFAULT_STATE: WorkspacesState = {
  workspaces: [{ id: DEFAULT_WORKSPACE_ID, name: TEXT.defaultName }],
  activeId: DEFAULT_WORKSPACE_ID
};

function workspacesFilePath(): string {
  return join(app.getPath("userData"), "workspaces.json");
}

let state: WorkspacesState = structuredClone(DEFAULT_STATE);

function persistWorkspaces(): void {
  writeFileAtomicSync(workspacesFilePath(), JSON.stringify(state, null, 2));
}

export function workspaceIdFromSceneFile(name: string): string | null {
  if (!name.startsWith(SCENE_FILE_PREFIX) || !name.endsWith(SCENE_FILE_SUFFIX)) return null;
  const id = name.slice(SCENE_FILE_PREFIX.length, -SCENE_FILE_SUFFIX.length);
  return WORKSPACE_ID_PATTERN.test(id) ? id : null;
}

// A single line: a line break would run a second command that the user has not seen.
export function isValidDevCommand(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim() !== "" &&
    value.length <= DEV_COMMAND_MAX_LENGTH &&
    !CONTROL_CHARACTER_REGEX.test(value)
  );
}

function isValidWorkspace(value: unknown): value is Workspace {
  const workspace = value as Partial<Workspace> | null;
  return (
    typeof workspace?.id === "string" &&
    WORKSPACE_ID_PATTERN.test(workspace.id) &&
    typeof workspace.name === "string" &&
    (workspace.folder === undefined || typeof workspace.folder === "string") &&
    (workspace.devCommand === undefined || isValidDevCommand(workspace.devCommand))
  );
}

function parseWorkspacesState(json: string): WorkspacesState | null {
  let parsed: { workspaces?: unknown; activeId?: unknown } | null;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed?.workspaces)) return null;
  const workspaces = parsed.workspaces.filter(isValidWorkspace);
  if (workspaces.length === 0) return null;
  const active = workspaces.find((workspace) => workspace.id === parsed.activeId);
  return { workspaces, activeId: (active ?? workspaces[0]).id };
}

// Commands run as soon as their workspace opens: never trust the ones of an imported file.
export function removeDevCommands(json: string): string {
  const importedState = parseWorkspacesState(json);
  if (!importedState) return json;
  const workspaces = importedState.workspaces.map((workspace) => ({
    ...workspace,
    devCommand: undefined
  }));
  return JSON.stringify({ ...importedState, workspaces }, null, 2);
}

export function loadWorkspaces(): void {
  const filePath = workspacesFilePath();
  const previousNames = new Map(state.workspaces.map(({ id, name }) => [id, name]));
  const savedState = existsSync(filePath)
    ? parseWorkspacesState(readFileSync(filePath, "utf-8"))
    : null;

  if (!savedState && existsSync(filePath)) {
    renameSync(filePath, `${filePath}.corrupt-${Date.now()}`);
  }
  state = savedState ?? structuredClone(DEFAULT_STATE);

  const userDataPath = app.getPath("userData");

  // Migration: rename legacy scene.json → scene-default.json on first launch
  const oldScenePath = join(userDataPath, "scene.json");
  const newScenePath = join(userDataPath, "scene-default.json");
  if (existsSync(oldScenePath) && !existsSync(newScenePath)) {
    renameSync(oldScenePath, newScenePath);
  }

  // A canvas missing from the list means the list was lost, damaged or replaced by an import.
  // Add it back rather than deleting the user's work.
  const recovered = readdirSync(userDataPath)
    .map(workspaceIdFromSceneFile)
    .filter((id): id is string => id !== null && !isKnownWorkspace(id))
    .map((id) => ({ id, name: previousNames.get(id) ?? TEXT.recoveredName }));
  if (recovered.length > 0) {
    state.workspaces.push(...recovered);
    persistWorkspaces();
  }
}

export function isKnownWorkspace(id: string): boolean {
  return state.workspaces.some((workspace) => workspace.id === id);
}

export function getActiveWorkspaceId(): string {
  return state.activeId;
}

export function getActiveWorkspaceFolder(): string | undefined {
  return getWorkspaceFolder(state.activeId);
}

export function getWorkspaceFolder(id: string): string | undefined {
  return state.workspaces.find((workspace) => workspace.id === id)?.folder;
}

export function getActiveDevCommand(): string | undefined {
  return state.workspaces.find((workspace) => workspace.id === state.activeId)?.devCommand;
}

// The command typed the last time this folder was opened.
export function getLastDevCommand(folder: string): string | undefined {
  return state.workspaces.findLast((workspace) => workspace.folder === folder)?.devCommand;
}

export function setWorkspaceFolder(id: string, folder: string): void {
  const workspace = state.workspaces.find((workspace) => workspace.id === id);
  if (!workspace) return;
  workspace.folder = folder;
  delete workspace.devCommand; // it belongs to the previous folder
  persistWorkspaces();
}

export function getWorkspacesState(): WorkspacesState {
  return state;
}

export function createWorkspace(
  name: string,
  folder?: string,
  devCommand?: string
): WorkspacesState {
  const id = crypto.randomUUID();
  state.workspaces.push({ id, name, folder, devCommand });
  state.activeId = id;
  persistWorkspaces();
  return state;
}

export function renameWorkspace(id: string, name: string): WorkspacesState {
  const workspace = state.workspaces.find((workspace: Workspace) => workspace.id === id);
  if (workspace) {
    workspace.name = name;
    persistWorkspaces();
  }
  return state;
}

export function deleteWorkspace(id: string): WorkspacesState {
  if (state.workspaces.length <= 1) return state;
  const isActive = id === state.activeId;
  state.workspaces = state.workspaces.filter((workspace: Workspace) => workspace.id !== id);
  if (isActive) {
    state.activeId = state.workspaces[0].id;
  }
  persistWorkspaces();
  removeFile(join(app.getPath("userData"), `${SCENE_FILE_PREFIX}${id}${SCENE_FILE_SUFFIX}`));
  return state;
}

export function switchWorkspace(id: string): WorkspacesState {
  const exists = state.workspaces.find((workspace: Workspace) => workspace.id === id);
  if (!exists || id === state.activeId) return state;
  state.activeId = id;
  persistWorkspaces();
  return state;
}
