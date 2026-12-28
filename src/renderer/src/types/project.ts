import type { AgentType, EditorType } from "../../../shared/types";

// What "Open project" adds to the new workspace.
export interface ProjectPanels {
  editorType: EditorType | null;
  agentType: AgentType | null;
  // Runs this command and shows the page it serves.
  devCommand: string | null;
  // Plain terminal, when there is no command.
  shell: string | null;
}
