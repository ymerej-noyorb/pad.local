import type { AgentType, EditorType } from "../../../shared/types";

// What "Open project" adds to the new workspace.
export interface ProjectPanels {
  editorType: EditorType | null;
  agentType: AgentType | null;
  // Runs the development command and shows the page it serves.
  devServer: boolean;
  shell: string | null;
}
