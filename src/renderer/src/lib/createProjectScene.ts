import { createEmbeddableAt, NODE_HEIGHT, NODE_WIDTH } from "./createEmbeddable";
import type { ExcalidrawEmbeddableElement } from "@excalidraw/excalidraw/element/types";
import type { EmbeddableType } from "../types/embeddable";
import type { ProjectPanels } from "../types/project";
import type { NormalizedZoomValue, SavedScene } from "../types/scene";

const COLUMN_COUNT = 2;
const PANEL_GAP = 40;
// Leaves room for the toolbars around the panels.
const VIEWPORT_MARGIN = 90;
const MAX_ZOOM = 1;

export function createProjectScene(panels: ProjectPanels, theme: "light" | "dark"): SavedScene {
  const elements: ExcalidrawEmbeddableElement[] = [];

  function addPanel(type: EmbeddableType, data: Record<string, string>): string {
    const column = elements.length % COLUMN_COUNT;
    const row = Math.floor(elements.length / COLUMN_COUNT);
    const x = column * (NODE_WIDTH + PANEL_GAP);
    const y = row * (NODE_HEIGHT + PANEL_GAP);
    const element = createEmbeddableAt(type, data, x, y);
    elements.push(element);
    return element.id;
  }

  if (panels.editorType) addPanel("editor", { editorType: panels.editorType });
  if (panels.agentType) addPanel("terminal", { agentType: panels.agentType });
  if (panels.devCommand) {
    const serverTerminalId = addPanel("terminal", { devServer: "true" });
    // Opens the address printed by the server.
    addPanel("browser", { url: "", serverTerminalId });
  } else if (panels.shell) {
    addPanel("terminal", { shell: panels.shell });
  }

  const columns = Math.min(elements.length, COLUMN_COUNT);
  const rows = Math.ceil(elements.length / COLUMN_COUNT);
  const width = columns * (NODE_WIDTH + PANEL_GAP) - PANEL_GAP;
  const height = rows * (NODE_HEIGHT + PANEL_GAP) - PANEL_GAP;
  const zoom = Math.min(
    MAX_ZOOM,
    (window.innerWidth - 2 * VIEWPORT_MARGIN) / width,
    (window.innerHeight - 2 * VIEWPORT_MARGIN) / height
  );

  return {
    elements,
    appState: {
      scrollX: (window.innerWidth / zoom - width) / 2,
      scrollY: (window.innerHeight / zoom - height) / 2,
      zoom: { value: zoom as NormalizedZoomValue },
      theme
    }
  };
}
