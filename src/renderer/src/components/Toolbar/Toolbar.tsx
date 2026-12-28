import { useEffect, useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import {
  IconBrandVscode,
  IconBrandOpenai,
  IconBrandWindows,
  IconBrandPowershell,
  IconBrandGit,
  IconBrandGithubCopilot,
  IconCode,
  IconRocket,
  IconTerminal,
  IconRobot,
  IconWorld,
  IconInfoCircle,
  IconFolders
} from "@tabler/icons-react";
import { createEmbeddableElement } from "../../lib/createEmbeddable";
import { normalizeUrl } from "../../lib/normalizeUrl";
import type {
  AgentInfo,
  AgentType,
  AiProvider,
  EditorType,
  EditorInfo,
  ProjectInfo,
  ShellInfo,
  Workspace
} from "../../../../shared/types";
import { AI_PROVIDERS } from "../../../../shared/aiProviders";
import Icon from "../Icon";
import Picker, { type PickerOption } from "./Picker";
import AboutPanel from "../About/AboutPanel";
import BrowserUrlInput from "../Browser/BrowserUrlInput";
import ProjectPanel from "../Project/ProjectPanel";
import type { ProjectPanels } from "../../types/project";
import WorkspacePanel from "../WorkspaceSwitcher/WorkspacePanel";
import StoragePanel from "../Storage/StoragePanel";

interface Props {
  excalidrawAPI: ExcalidrawImperativeAPI;
  workspaces: Workspace[];
  activeWorkspaceId: string;
  isSwitching: boolean;
  onSwitchWorkspace: (id: string) => void;
  onRenameWorkspace: (id: string, name: string) => void;
  onCreateWorkspace: () => void;
  onOpenProject: (panels: ProjectPanels) => void;
  onDeleteWorkspace: (id: string) => void;
  // Resolves to false when the user closes the dialog without choosing.
  onChooseWorkspaceFolder: (id: string) => Promise<boolean>;
}

const ICON_PX = 20;
const SI_ICON_PX = 16;
const BUTTON_SIZE = "2.25rem";
const TABLER_STROKE = 1.5;
const ISLAND_GAP = "0.125rem";
const ISLAND_PADDING = "0.375rem";

const TEXT = {
  openProject: "Open project",
  workspaces: "Workspaces",
  addEditor: "New editor",
  addTerminal: "New terminal",
  addBrowser: "New browser",
  about: "About"
} as const;

const EDITOR_ICONS: Record<EditorType, React.JSX.Element> = {
  vscode: <IconBrandVscode size={ICON_PX} stroke={TABLER_STROKE} />,
  cursor: <Icon name="cursor" size={ICON_PX} />,
  windsurf: <Icon name="windsurf" size={ICON_PX} />,
  vscodium: <Icon name="vscodium" size={ICON_PX} />
};

const AGENT_ICONS: Record<AgentType, React.JSX.Element> = {
  claude: <Icon name="claude" size={SI_ICON_PX} />,
  copilot: <IconBrandGithubCopilot size={ICON_PX} stroke={TABLER_STROKE} />,
  codex: <IconBrandOpenai size={ICON_PX} stroke={TABLER_STROKE} />,
  cursor: <Icon name="cursor" size={SI_ICON_PX} />,
  antigravity: <IconRobot size={ICON_PX} stroke={TABLER_STROKE} />,
  opencode: <Icon name="opencode" size={SI_ICON_PX} />,
  pi: <Icon name="pi" size={SI_ICON_PX} />,
  mistral: <Icon name="mistral" size={SI_ICON_PX} />,
  grok: <IconRobot size={ICON_PX} stroke={TABLER_STROKE} />
};

const AI_ICONS: Record<AiProvider, React.JSX.Element> = {
  claude: <Icon name="claude" size={SI_ICON_PX} />,
  chatgpt: <IconBrandOpenai size={ICON_PX} stroke={TABLER_STROKE} />,
  gemini: <Icon name="gemini" size={SI_ICON_PX} />,
  copilot: <IconBrandGithubCopilot size={ICON_PX} stroke={TABLER_STROKE} />,
  deepseek: <Icon name="deepseek" size={SI_ICON_PX} />,
  perplexity: <Icon name="perplexity" size={SI_ICON_PX} />,
  mistral: <Icon name="mistral" size={SI_ICON_PX} />
};

const AI_OPTIONS: PickerOption[] = AI_PROVIDERS.map((provider, index) => ({
  startsGroup: index === 0,
  value: provider.id,
  label: provider.label,
  icon: AI_ICONS[provider.id]
}));

function getShellIcon(label: string): React.JSX.Element {
  const lower = label.toLowerCase();
  if (lower.includes("powershell"))
    return <IconBrandPowershell size={ICON_PX} stroke={TABLER_STROKE} />;
  if (lower.includes("git")) return <IconBrandGit size={ICON_PX} stroke={TABLER_STROKE} />;
  if (lower.includes("bash")) return <Icon name="bash" size={ICON_PX} />;
  if (lower.includes("zsh")) return <Icon name="zsh" size={ICON_PX} />;
  if (lower.includes("fish")) return <Icon name="fish" size={ICON_PX} />;
  if (lower.includes("dash")) return <Icon name="dash" size={ICON_PX} />;
  if (lower === "nu") return <Icon name="nushell" size={ICON_PX} />;
  if (lower.includes("cmd")) return <IconBrandWindows size={ICON_PX} stroke={TABLER_STROKE} />;
  return <IconTerminal size={ICON_PX} stroke={TABLER_STROKE} />;
}

function ToolButton({
  icon,
  title,
  onClick,
  buttonRef
}: {
  icon: React.ReactNode;
  title: string;
  onClick: () => void;
  buttonRef?: React.RefObject<HTMLButtonElement | null>;
}): React.JSX.Element {
  const [hovered, setHovered] = useState(false);

  return (
    <button
      ref={buttonRef}
      title={title}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        width: BUTTON_SIZE,
        height: BUTTON_SIZE,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        border: 0,
        borderRadius: "var(--border-radius-lg, 0.5rem)",
        background: hovered ? "var(--button-hover-bg)" : "transparent",
        color: "var(--icon-fill-color, #e3e3e8)",
        cursor: "pointer",
        padding: 0
      }}
    >
      {icon}
    </button>
  );
}

function addBrowserPanel(excalidrawAPI: ExcalidrawImperativeAPI, url: string): void {
  const { scrollX, scrollY, zoom } = excalidrawAPI.getAppState();
  const existingElements = excalidrawAPI.getSceneElements();
  const newElement = createEmbeddableElement(
    "browser",
    { url: normalizeUrl(url) },
    scrollX,
    scrollY,
    zoom.value,
    existingElements
  );
  excalidrawAPI.updateScene({ elements: [...existingElements, newElement] });
}

export default function Toolbar({
  excalidrawAPI,
  workspaces,
  activeWorkspaceId,
  isSwitching,
  onSwitchWorkspace,
  onRenameWorkspace,
  onCreateWorkspace,
  onOpenProject,
  onDeleteWorkspace,
  onChooseWorkspaceFolder
}: Props): React.JSX.Element {
  const [editorOptions, setEditorOptions] = useState<PickerOption[]>([]);
  const [detectedEditors, setDetectedEditors] = useState<EditorInfo[]>([]);
  const [shellOptions, setShellOptions] = useState<PickerOption[]>([]);
  const [project, setProject] = useState<ProjectInfo | null>(null);
  const [agentOptions, setAgentOptions] = useState<PickerOption[]>([]);
  const [activePicker, setActivePicker] = useState<
    "project" | "workspace" | "editor" | "terminal" | "browser" | "about" | "storage" | null
  >(null);

  const toolbarRef = useRef<HTMLDivElement>(null);
  const workspaceButtonRef = useRef<HTMLButtonElement>(null);
  const editorButtonRef = useRef<HTMLButtonElement>(null);
  const terminalButtonRef = useRef<HTMLButtonElement>(null);
  const browserButtonRef = useRef<HTMLButtonElement>(null);
  const aboutButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    window.api.detectEditors().then((editors: EditorInfo[]) => {
      setDetectedEditors(editors);
      setEditorOptions(
        editors.map((editor) => ({
          value: editor.type,
          label: editor.label,
          icon: EDITOR_ICONS[editor.type as EditorType]
        }))
      );
    });
    window.api.detectShells().then((shells: ShellInfo[]) => {
      setShellOptions(
        shells.map((shell) => ({
          value: shell.path,
          label: shell.label,
          icon: getShellIcon(shell.label)
        }))
      );
    });
    window.api.detectAgents().then((agents: AgentInfo[]) => {
      setAgentOptions(
        agents.map((agent) => ({
          value: agent.type,
          label: agent.label,
          icon: AGENT_ICONS[agent.type]
        }))
      );
    });
  }, []);

  // Links that open a new window, clicked in a Browser or AI panel.
  useEffect(
    () => window.api.onOpenBrowserPanel((url) => addBrowserPanel(excalidrawAPI, url)),
    [excalidrawAPI]
  );

  async function handleChooseProject(): Promise<void> {
    setActivePicker(null);
    const chosenProject = await window.api.chooseProject();
    if (!chosenProject) return;
    setProject(chosenProject);
    setActivePicker("project");
  }

  function handleEditorSelect(editorType: string): void {
    setActivePicker(null);
    const { scrollX, scrollY, zoom } = excalidrawAPI.getAppState();
    const existingElements = excalidrawAPI.getSceneElements();
    const newElement = createEmbeddableElement(
      "editor",
      { editorType },
      scrollX,
      scrollY,
      zoom.value,
      existingElements
    );
    excalidrawAPI.updateScene({ elements: [...existingElements, newElement] });
  }

  function handleShellSelect(shell: string): void {
    setActivePicker(null);
    const { scrollX, scrollY, zoom } = excalidrawAPI.getAppState();
    const existingElements = excalidrawAPI.getSceneElements();
    const newElement = createEmbeddableElement(
      "terminal",
      { shell },
      scrollX,
      scrollY,
      zoom.value,
      existingElements
    );
    excalidrawAPI.updateScene({ elements: [...existingElements, newElement] });
  }

  async function handleAgentSelect(agentType: string): Promise<void> {
    setActivePicker(null);
    // An agent works on the files around it: never start one in the home folder.
    const hasFolder = workspaces.some(({ id, folder }) => id === activeWorkspaceId && folder);
    if (!hasFolder && !(await onChooseWorkspaceFolder(activeWorkspaceId))) return;
    const { scrollX, scrollY, zoom } = excalidrawAPI.getAppState();
    const existingElements = excalidrawAPI.getSceneElements();
    const newElement = createEmbeddableElement(
      "terminal",
      { agentType },
      scrollX,
      scrollY,
      zoom.value,
      existingElements
    );
    excalidrawAPI.updateScene({ elements: [...existingElements, newElement] });
  }

  function handleTerminalSelect(value: string): void {
    if (agentOptions.some((option) => option.value === value)) handleAgentSelect(value);
    else handleShellSelect(value);
  }

  function handleBrowserAdd(url: string): void {
    setActivePicker(null);
    addBrowserPanel(excalidrawAPI, url);
  }

  function handleAiSelect(providerId: string): void {
    setActivePicker(null);
    const provider = AI_PROVIDERS.find((p) => p.id === providerId);
    if (!provider) return;
    const { scrollX, scrollY, zoom } = excalidrawAPI.getAppState();
    const existingElements = excalidrawAPI.getSceneElements();
    const newElement = createEmbeddableElement(
      "ai",
      { providerId: provider.id, url: provider.url },
      scrollX,
      scrollY,
      zoom.value,
      existingElements
    );
    excalidrawAPI.updateScene({ elements: [...existingElements, newElement] });
  }

  return (
    <>
      <div
        ref={toolbarRef}
        style={{
          display: "flex",
          gap: ISLAND_GAP,
          background: "var(--island-bg-color)",
          borderRadius: "var(--border-radius-lg, 0.5rem)",
          boxShadow: "var(--shadow-island)",
          padding: ISLAND_PADDING
        }}
      >
        <ToolButton
          icon={<IconRocket size={ICON_PX} stroke={TABLER_STROKE} />}
          title={TEXT.openProject}
          onClick={handleChooseProject}
        />
        <ToolButton
          buttonRef={workspaceButtonRef}
          icon={<IconFolders size={ICON_PX} stroke={TABLER_STROKE} />}
          title={TEXT.workspaces}
          onClick={() => setActivePicker(activePicker === "workspace" ? null : "workspace")}
        />
        <ToolButton
          buttonRef={editorButtonRef}
          icon={<IconCode size={ICON_PX} stroke={TABLER_STROKE} />}
          title={TEXT.addEditor}
          onClick={() => setActivePicker(activePicker === "editor" ? null : "editor")}
        />
        <ToolButton
          buttonRef={terminalButtonRef}
          icon={<IconTerminal size={ICON_PX} stroke={TABLER_STROKE} />}
          title={TEXT.addTerminal}
          onClick={() => setActivePicker(activePicker === "terminal" ? null : "terminal")}
        />
        <ToolButton
          buttonRef={browserButtonRef}
          icon={<IconWorld size={ICON_PX} stroke={TABLER_STROKE} />}
          title={TEXT.addBrowser}
          onClick={() => setActivePicker(activePicker === "browser" ? null : "browser")}
        />
        <ToolButton
          buttonRef={aboutButtonRef}
          icon={<IconInfoCircle size={ICON_PX} stroke={TABLER_STROKE} />}
          title={TEXT.about}
          onClick={() => setActivePicker(activePicker === "about" ? null : "about")}
        />
      </div>

      {activePicker === "project" && project && (
        <ProjectPanel
          project={project}
          editorOptions={editorOptions}
          agentOptions={agentOptions}
          shellOptions={shellOptions}
          positionRef={toolbarRef}
          onOpen={(panels) => {
            setActivePicker(null);
            onOpenProject(panels);
          }}
          onClose={() => setActivePicker(null)}
        />
      )}

      {activePicker === "workspace" && (
        <WorkspacePanel
          anchorRef={workspaceButtonRef}
          positionRef={toolbarRef}
          onClose={() => setActivePicker(null)}
          workspaces={workspaces}
          activeId={activeWorkspaceId}
          isSwitching={isSwitching}
          onSwitch={onSwitchWorkspace}
          onRename={onRenameWorkspace}
          onCreate={onCreateWorkspace}
          onDelete={onDeleteWorkspace}
          onChooseFolder={onChooseWorkspaceFolder}
        />
      )}

      {activePicker === "editor" && editorOptions.length > 0 && (
        <Picker
          options={editorOptions}
          onSelect={handleEditorSelect}
          onClose={() => setActivePicker(null)}
          anchorRef={editorButtonRef}
          positionRef={toolbarRef}
        />
      )}

      {activePicker === "terminal" && shellOptions.length > 0 && (
        <Picker
          options={[
            ...shellOptions,
            ...agentOptions.map((option, index) => ({ ...option, startsGroup: index === 0 }))
          ]}
          onSelect={handleTerminalSelect}
          onClose={() => setActivePicker(null)}
          anchorRef={terminalButtonRef}
          positionRef={toolbarRef}
        />
      )}

      {activePicker === "browser" && (
        <BrowserUrlInput
          anchorRef={browserButtonRef}
          positionRef={toolbarRef}
          onSubmit={handleBrowserAdd}
          options={AI_OPTIONS}
          onSelect={handleAiSelect}
          onClose={() => setActivePicker(null)}
        />
      )}

      {activePicker === "about" && (
        <AboutPanel
          anchorRef={aboutButtonRef}
          positionRef={toolbarRef}
          onClose={() => setActivePicker(null)}
          onOpenStorage={() => setActivePicker("storage")}
          editors={detectedEditors}
        />
      )}

      {activePicker === "storage" && (
        <StoragePanel
          anchorRef={aboutButtonRef}
          positionRef={toolbarRef}
          onClose={() => setActivePicker(null)}
        />
      )}
    </>
  );
}
