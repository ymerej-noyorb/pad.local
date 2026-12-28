import { useCallback, useEffect, useMemo, useState } from "react";
import { Excalidraw } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import "@excalidraw/excalidraw/index.css";

import EditorPanel from "./components/Editor/EditorPanel";
import TerminalPanel from "./components/Terminal/TerminalPanel";
import AiPanel from "./components/AI/AiPanel";
import BrowserPanel from "./components/Browser/BrowserPanel";
import Icon from "./components/Icon";
import LoadingOverlay from "./components/LoadingOverlay";
import Toolbar from "./components/Toolbar/Toolbar";
import UpdateNotice from "./components/Update/UpdateNotice";
import { useScene } from "./hooks/useScene";
import { createProjectScene } from "./lib/createProjectScene";
import { createScrollLock } from "./lib/lockEmbeddables";
import { colors } from "./theme";
import type { ProjectPanels } from "./types/project";
import type { AgentType, AiProvider, EditorType, Workspace } from "../../shared/types";

const EMBEDDABLE_TYPE_EDITOR = "editor";
const EMBEDDABLE_TYPE_TERMINAL = "terminal";
const EMBEDDABLE_TYPE_AI = "ai";
const EMBEDDABLE_TYPE_BROWSER = "browser";
const DISMISSED_VERSION_STORAGE_KEY = "pad.local:dismissedVersion";

const CANVAS_ACTIONS = {
  changeViewBackgroundColor: false,
  clearCanvas: false,
  export: false,
  loadScene: false,
  saveToActiveFile: false,
  saveAsImage: false
} as const;

export default function App(): React.JSX.Element {
  const [excalidrawAPI, setExcalidrawAPI] = useState<ExcalidrawImperativeAPI | null>(null);
  const [scrollLocked, setScrollLocked] = useState(false);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>("");
  const [displayedWorkspaceId, setDisplayedWorkspaceId] = useState<string>("");
  const [isSwitching, setIsSwitching] = useState(false);
  const [newerVersion, setNewerVersion] = useState<string | null>(null);

  const { initialData, ready, handleChange, forceSave } = useScene(activeWorkspaceId);
  const handleScrollChange = useMemo(() => createScrollLock(setScrollLocked), []);
  // Null-out the API reference while Excalidraw is unmounted so stale callbacks are never called.
  const activeExcalidrawAPI = ready ? excalidrawAPI : null;
  // Excalidraw starts in light mode until it has loaded the scene: give it the theme until then.
  // Afterwards it must be undefined, or the theme button of the menu disappears.
  const startupTheme =
    displayedWorkspaceId === activeWorkspaceId ? undefined : initialData?.appState.theme;

  useEffect(() => {
    window.api.listWorkspaces().then((state) => {
      setWorkspaces(state.workspaces);
      setActiveWorkspaceId(state.activeId);
    });
    window.api.findNewerVersion().then((version) => {
      if (version !== localStorage.getItem(DISMISSED_VERSION_STORAGE_KEY)) setNewerVersion(version);
    });
  }, []);

  function handleDismissUpdate(): void {
    if (newerVersion) localStorage.setItem(DISMISSED_VERSION_STORAGE_KEY, newerVersion);
    setNewerVersion(null);
  }

  async function handleSwitchWorkspace(id: string): Promise<void> {
    setIsSwitching(true);
    await forceSave();
    const updated = await window.api.switchWorkspace(id);
    setWorkspaces(updated.workspaces);
    setActiveWorkspaceId(updated.activeId);
    setIsSwitching(false);
  }

  async function handleCreateWorkspace(): Promise<void> {
    await forceSave();
    const updated = await window.api.createWorkspace("New workspace");
    setWorkspaces(updated.workspaces);
    setActiveWorkspaceId(updated.activeId);
  }

  async function handleOpenProject(panels: ProjectPanels): Promise<void> {
    await forceSave();
    const theme = excalidrawAPI?.getAppState().theme === "light" ? "light" : "dark";
    const scene = createProjectScene(panels, theme);
    const updated = await window.api.createProject(panels.devCommand);
    // Saved first, so that the new workspace opens with its panels.
    await window.api.saveScene(updated.activeId, JSON.stringify(scene));
    setWorkspaces(updated.workspaces);
    setActiveWorkspaceId(updated.activeId);
  }

  async function handleRenameWorkspace(id: string, name: string): Promise<void> {
    const updated = await window.api.renameWorkspace(id, name);
    setWorkspaces(updated.workspaces);
  }

  async function handleDeleteWorkspace(id: string): Promise<void> {
    const isActive = id === activeWorkspaceId;
    if (isActive) await forceSave();
    const updated = await window.api.deleteWorkspace(id);
    setWorkspaces(updated.workspaces);
    if (updated.activeId !== activeWorkspaceId) {
      setActiveWorkspaceId(updated.activeId);
    }
  }

  async function handleChooseWorkspaceFolder(id: string): Promise<boolean> {
    const updated = await window.api.chooseWorkspaceFolder(id);
    setWorkspaces(updated.workspaces);
    return updated.workspaces.some((workspace) => workspace.id === id && workspace.folder);
  }

  const renderEmbeddable = useCallback<
    NonNullable<React.ComponentProps<typeof Excalidraw>["renderEmbeddable"]>
  >(
    (element, appState) => {
      const type = element.customData?.type;
      const theme = appState.theme === "light" ? "light" : "dark";

      if (type === EMBEDDABLE_TYPE_EDITOR) {
        const editorType = (element.customData?.editorType ?? "vscode") as EditorType;
        return <EditorPanel editorType={editorType} theme={theme} scrollLocked={scrollLocked} />;
      }

      if (type === EMBEDDABLE_TYPE_TERMINAL) {
        const shell = (element.customData?.shell ?? "") as string;
        const agentType = element.customData?.agentType as AgentType | undefined;
        return (
          <TerminalPanel
            id={element.id}
            shell={shell}
            agentType={agentType}
            devServer={element.customData?.devServer === "true"}
            scrollLocked={scrollLocked}
          />
        );
      }

      if (type === EMBEDDABLE_TYPE_AI) {
        const providerId = element.customData?.providerId as AiProvider;
        const url = element.customData?.url as string;
        return (
          <AiPanel providerId={providerId} url={url} theme={theme} scrollLocked={scrollLocked} />
        );
      }

      if (type === EMBEDDABLE_TYPE_BROWSER) {
        const url = (element.customData?.url ?? "") as string;
        const serverTerminalId = element.customData?.serverTerminalId as string | undefined;
        const touchCapable = (element.customData?.touchCapable ?? false) as boolean;
        const touchEnabled = (element.customData?.touchEnabled ?? false) as boolean;
        return (
          <BrowserPanel
            url={url}
            serverTerminalId={serverTerminalId}
            touchCapable={touchCapable}
            touchEnabled={touchEnabled}
            width={element.width}
            height={element.height}
            theme={theme}
            scrollLocked={scrollLocked}
            onResize={(width, height) => {
              activeExcalidrawAPI?.updateScene({
                elements: activeExcalidrawAPI
                  .getSceneElements()
                  .map((el) => (el.id === element.id ? { ...el, width, height } : el))
              });
            }}
            onUrlChange={(newUrl) => {
              activeExcalidrawAPI?.updateScene({
                elements: activeExcalidrawAPI
                  .getSceneElements()
                  .map((el) =>
                    el.id === element.id
                      ? { ...el, customData: { ...el.customData, url: newUrl } }
                      : el
                  )
              });
            }}
            onLeaveServer={() => {
              activeExcalidrawAPI?.updateScene({
                elements: activeExcalidrawAPI
                  .getSceneElements()
                  .map((el) =>
                    el.id === element.id
                      ? { ...el, customData: { ...el.customData, serverTerminalId: undefined } }
                      : el
                  )
              });
            }}
            onTouchStateChange={(newTouchCapable, newTouchEnabled) => {
              activeExcalidrawAPI?.updateScene({
                elements: activeExcalidrawAPI.getSceneElements().map((el) =>
                  el.id === element.id
                    ? {
                        ...el,
                        customData: {
                          ...el.customData,
                          touchCapable: newTouchCapable,
                          touchEnabled: newTouchEnabled
                        }
                      }
                    : el
                )
              });
            }}
          />
        );
      }

      return null;
    },
    [scrollLocked, activeExcalidrawAPI]
  );

  return (
    <div style={{ position: "fixed", inset: 0 }}>
      {ready && (
        <Excalidraw
          excalidrawAPI={setExcalidrawAPI}
          initialData={initialData ?? undefined}
          theme={startupTheme}
          gridModeEnabled
          renderEmbeddable={renderEmbeddable}
          validateEmbeddable={(link) =>
            link === EMBEDDABLE_TYPE_EDITOR ||
            link === EMBEDDABLE_TYPE_TERMINAL ||
            link === EMBEDDABLE_TYPE_AI ||
            link === EMBEDDABLE_TYPE_BROWSER
          }
          onChange={(elements, appState, files) => {
            setDisplayedWorkspaceId(activeWorkspaceId);
            handleChange(elements, appState, files);
          }}
          onScrollChange={handleScrollChange}
          renderTopRightUI={() =>
            activeExcalidrawAPI ? (
              <div
                style={{
                  position: "fixed",
                  bottom: "1.5rem",
                  left: 0,
                  right: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "0.5rem",
                  pointerEvents: "none",
                  zIndex: 10
                }}
              >
                {newerVersion && (
                  <div style={{ pointerEvents: "auto" }}>
                    <UpdateNotice version={newerVersion} onDismiss={handleDismissUpdate} />
                  </div>
                )}
                <div style={{ pointerEvents: "auto" }}>
                  <Toolbar
                    excalidrawAPI={activeExcalidrawAPI}
                    workspaces={workspaces}
                    activeWorkspaceId={activeWorkspaceId}
                    isSwitching={isSwitching}
                    onSwitchWorkspace={handleSwitchWorkspace}
                    onRenameWorkspace={handleRenameWorkspace}
                    onCreateWorkspace={handleCreateWorkspace}
                    onOpenProject={handleOpenProject}
                    onDeleteWorkspace={handleDeleteWorkspace}
                    onChooseWorkspaceFolder={handleChooseWorkspaceFolder}
                  />
                </div>
              </div>
            ) : null
          }
          UIOptions={{ canvasActions: CANVAS_ACTIONS }}
        />
      )}
      <LoadingOverlay
        icon={<Icon name="excalidraw" size={48} />}
        color={colors.overlay0}
        background={colors.base}
        loaded={activeExcalidrawAPI !== null}
      />
    </div>
  );
}
