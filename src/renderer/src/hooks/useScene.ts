import { useCallback, useEffect, useRef, useState } from "react";
import type { Excalidraw } from "@excalidraw/excalidraw";
import type { SavedScene, NormalizedZoomValue } from "../types/scene";

type ExcalidrawChangeHandler = NonNullable<React.ComponentProps<typeof Excalidraw>["onChange"]>;
type CurrentScene = {
  workspaceId: string;
  elements: Parameters<ExcalidrawChangeHandler>[0];
  appState: Parameters<ExcalidrawChangeHandler>[1];
  files: Parameters<ExcalidrawChangeHandler>[2];
};

const SAVE_DEBOUNCE_MS = 500;
// Excalidraw reports changes continuously while drawing or panning: save at least this often.
const SAVE_MAX_DELAY_MS = 5000;

const DEFAULT_SCENE: SavedScene = {
  elements: [],
  appState: { scrollX: 0, scrollY: 0, theme: "dark" }
};

export function useScene(workspaceId: string): {
  initialData: SavedScene | null;
  ready: boolean;
  handleChange: ExcalidrawChangeHandler;
  forceSave: () => Promise<void>;
} {
  // Keyed by workspaceId so that initialData is null (ready=false) whenever the
  // loaded workspace does not yet match the requested one — no synchronous setState needed.
  const [sceneData, setSceneData] = useState<{ workspaceId: string; data: SavedScene } | null>(
    null
  );
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const currentScene = useRef<CurrentScene | null>(null);
  const lastSavedScene = useRef<CurrentScene | null>(null);
  // Time of the oldest change waiting for the save timer.
  const waitingSince = useRef<number | null>(null);

  const initialData = sceneData?.workspaceId === workspaceId ? sceneData.data : null;
  const ready = initialData !== null;

  useEffect(() => {
    if (!workspaceId) return;
    clearTimeout(saveTimer.current);
    currentScene.current = null;
    waitingSince.current = null;
    window.api.loadScene(workspaceId).then((json: string | null) => {
      let data: SavedScene;
      if (json) {
        try {
          const parsed = JSON.parse(json) as SavedScene;
          // JSON deserializes zoom.value as a plain number; cast it back to the branded type.
          if (parsed.appState?.zoom !== undefined) {
            parsed.appState = {
              ...parsed.appState,
              zoom: { value: parsed.appState.zoom.value as NormalizedZoomValue }
            };
          }
          data = parsed;
        } catch {
          data = DEFAULT_SCENE;
        }
      } else {
        data = DEFAULT_SCENE;
      }
      setSceneData({ workspaceId, data });
    });
  }, [workspaceId]);

  const serializeScene = useCallback((scene: CurrentScene): string => {
    return JSON.stringify({
      elements: scene.elements,
      appState: {
        scrollX: scene.appState.scrollX,
        scrollY: scene.appState.scrollY,
        zoom: scene.appState.zoom,
        theme: scene.appState.theme
      },
      files: scene.files
    });
  }, []);

  const forceSave = useCallback(async (): Promise<void> => {
    clearTimeout(saveTimer.current);
    waitingSince.current = null;
    const scene = currentScene.current;
    if (!scene) return;
    await window.api.saveScene(scene.workspaceId, serializeScene(scene));
    lastSavedScene.current = scene;
  }, [serializeScene]);

  const handleChange: ExcalidrawChangeHandler = useCallback(
    (elements, appState, files) => {
      currentScene.current = { workspaceId, elements, appState, files };
      waitingSince.current ??= Date.now();
      const remainingDelay = waitingSince.current + SAVE_MAX_DELAY_MS - Date.now();
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(forceSave, Math.min(SAVE_DEBOUNCE_MS, remainingDelay));
    },
    [workspaceId, forceSave]
  );

  // Closing or reloading the window would drop the changes not written yet.
  useEffect(() => {
    function saveBeforeUnload(): void {
      const scene = currentScene.current;
      if (!scene || scene === lastSavedScene.current) return;
      window.api.saveSceneSync(scene.workspaceId, serializeScene(scene));
    }
    window.addEventListener("beforeunload", saveBeforeUnload);
    return () => window.removeEventListener("beforeunload", saveBeforeUnload);
  }, [serializeScene]);

  return { initialData, ready, handleChange, forceSave };
}
