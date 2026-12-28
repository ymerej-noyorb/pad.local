export type EditorType = "vscode" | "cursor" | "windsurf" | "vscodium";

export interface EditorInfo {
  type: EditorType;
  label: string;
  binary: string;
  version?: string;
}

export interface ShellInfo {
  path: string;
  label: string;
}

// Coding agents that run in a terminal.
export type AgentType =
  | "claude"
  | "copilot"
  | "codex"
  | "cursor"
  | "antigravity"
  | "opencode"
  | "pi"
  | "mistral"
  | "grok";

export interface AgentInfo {
  type: AgentType;
  label: string;
}

export type AiProvider =
  "claude" | "chatgpt" | "gemini" | "copilot" | "deepseek" | "perplexity" | "mistral";

export interface AiProviderInfo {
  id: AiProvider;
  label: string;
  url: string;
}

export interface Workspace {
  id: string;
  name: string;
  // Where new terminals, agents and editors start.
  folder?: string;
}

export interface ProjectInfo {
  name: string;
  // Null when the folder has no development script.
  devCommand: string | null;
}

export interface WorkspacesState {
  workspaces: Workspace[];
  activeId: string;
}

export interface DataFile {
  name: string;
  sizeBytes: number;
  lastModified: number;
  description: string;
  isCritical: boolean;
}

export type EditorError = "notFound" | "startFailed";

// Everything a terminal printed is numbered, so that a panel replaying the history can skip what
// it also receives live. "end" is the position after the last character.
export interface TerminalOutput {
  data: string;
  end: number;
}
