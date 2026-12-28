import type { EditorType } from "../shared/types";

export const EDITOR_PORTS: Record<EditorType, number> = {
  vscode: 8080,
  cursor: 8081,
  windsurf: 8082,
  vscodium: 8083
};

// Used when another program already listens on the editor's usual port.
export const EDITOR_FALLBACK_PORTS = [8084, 8085, 8086, 8087, 8088, 8089, 8090, 8091];
