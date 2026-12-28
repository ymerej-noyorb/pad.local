import { useEffect, useRef, useState } from "react";
import type { AgentType, EditorType, ProjectInfo } from "../../../../shared/types";
import type { ProjectPanels } from "../../types/project";
import type { PickerOption } from "../Toolbar/Picker";

const Z_INDEX = 9999;
const BORDER_RADIUS = 8;
const PADDING = 12;
const MENU_GAP = 8;
const ROW_HEIGHT = "2rem";
const FONT_SIZE = "0.9375rem";
const DETAIL_FONT_SIZE = "0.75rem";
const CONTROL_BORDER_RADIUS = 6;
const TITLE_FONT_WEIGHT = 600;

const TEXT = {
  editor: "Editor",
  agent: "Agent",
  devServer: "Server and page",
  devCommand: "Command that starts the server",
  devCommandPlaceholder: "Command to run",
  terminal: "Terminal",
  open: "Open"
} as const;

interface ProjectPanelProps {
  project: ProjectInfo;
  editorOptions: PickerOption[];
  agentOptions: PickerOption[];
  shellOptions: PickerOption[];
  positionRef: React.RefObject<HTMLElement | null>;
  onOpen: (panels: ProjectPanels) => void;
  onClose: () => void;
}

export default function ProjectPanel({
  project,
  editorOptions,
  agentOptions,
  shellOptions,
  positionRef,
  onOpen,
  onClose
}: ProjectPanelProps): React.JSX.Element | null {
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ bottom: number; left: number; width: number } | null>(
    null
  );
  // Null leaves the panel out.
  const [editor, setEditor] = useState<string | null>(editorOptions[0]?.value ?? null);
  const [agent, setAgent] = useState<string | null>(agentOptions[0]?.value ?? null);
  const [hasServer, setHasServer] = useState(project.devCommand !== null);
  const [command, setCommand] = useState(project.devCommand ?? "");
  const [shell, setShell] = useState<string | null>(shellOptions[0]?.value ?? null);

  const devCommand = hasServer ? command.trim() : null;
  const canOpen = devCommand === null ? Boolean(editor || agent || shell) : devCommand !== "";

  useEffect(() => {
    if (!positionRef.current) return;
    const rect = positionRef.current.getBoundingClientRect();
    setPosition({
      bottom: window.innerHeight - rect.top + MENU_GAP,
      left: rect.left + rect.width / 2,
      width: rect.width
    });
  }, [positionRef]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent): void {
      if (!panelRef.current?.contains(event.target as Node)) onClose();
    }
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", handleClickOutside);
    // Capture phase: Excalidraw stops the event before it bubbles up to the document.
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [onClose]);

  function handleOpen(): void {
    if (!canOpen) return;
    onOpen({
      editorType: editor as EditorType | null,
      agentType: agent as AgentType | null,
      devCommand,
      shell
    });
  }

  if (!position) return null;

  return (
    <div
      ref={panelRef}
      style={{
        position: "fixed",
        bottom: position.bottom,
        left: position.left,
        transform: "translateX(-50%)",
        width: position.width,
        boxSizing: "border-box",
        background: "var(--island-bg-color)",
        borderRadius: BORDER_RADIUS,
        boxShadow: "var(--shadow-island)",
        padding: PADDING,
        zIndex: Z_INDEX,
        color: "var(--text-primary-color)",
        fontSize: FONT_SIZE,
        fontFamily: "var(--ui-font)"
      }}
    >
      <div style={{ fontWeight: TITLE_FONT_WEIGHT, overflowWrap: "anywhere" }}>{project.name}</div>

      {editorOptions.length > 0 && (
        <ChoiceRow
          label={TEXT.editor}
          options={editorOptions}
          value={editor}
          onChange={setEditor}
        />
      )}
      {agentOptions.length > 0 && (
        <ChoiceRow label={TEXT.agent} options={agentOptions} value={agent} onChange={setAgent} />
      )}
      {/* Above the command: the panel grows upwards, so the field does not move while typing. */}
      {!hasServer && shellOptions.length > 0 && (
        <ChoiceRow label={TEXT.terminal} options={shellOptions} value={shell} onChange={setShell} />
      )}
      <ToggleRow label={TEXT.devServer} checked={hasServer} onChange={setHasServer} />
      <input
        type="text"
        aria-label={TEXT.devCommand}
        placeholder={TEXT.devCommandPlaceholder}
        value={command}
        title={command}
        spellCheck={false}
        onChange={(event) => {
          setCommand(event.target.value);
          setHasServer(event.target.value.trim() !== "");
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") handleOpen();
        }}
        style={{
          width: "100%",
          boxSizing: "border-box",
          padding: "0.375rem 0.5rem",
          border: 0,
          borderRadius: CONTROL_BORDER_RADIUS,
          background: "var(--button-hover-bg)",
          color: "var(--text-primary-color)",
          fontSize: DETAIL_FONT_SIZE,
          fontFamily: "monospace"
        }}
      />

      <button
        onClick={handleOpen}
        disabled={!canOpen}
        style={{
          width: "100%",
          height: ROW_HEIGHT,
          marginTop: PADDING,
          border: 0,
          borderRadius: CONTROL_BORDER_RADIUS,
          background: "var(--color-primary)",
          color: "var(--island-bg-color)",
          fontSize: FONT_SIZE,
          fontFamily: "var(--ui-font)",
          cursor: "pointer"
        }}
      >
        {TEXT.open}
      </button>
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
  children
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", height: ROW_HEIGHT }}>
      <label
        style={{ display: "flex", alignItems: "center", gap: "0.5rem", flex: 1, cursor: "pointer" }}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        {label}
      </label>
      {children}
    </div>
  );
}

function ChoiceRow({
  label,
  options,
  value,
  onChange
}: {
  label: string;
  options: PickerOption[];
  value: string | null;
  onChange: (value: string | null) => void;
}): React.JSX.Element {
  const [selected, setSelected] = useState(value ?? options[0]?.value);

  return (
    <ToggleRow
      label={label}
      checked={value !== null}
      onChange={(checked) => onChange(checked ? selected : null)}
    >
      <select
        aria-label={label}
        value={selected}
        disabled={value === null}
        onChange={(event) => {
          setSelected(event.target.value);
          onChange(event.target.value);
        }}
        style={{
          maxWidth: "55%",
          padding: "0.125rem 0.25rem",
          border: 0,
          borderRadius: CONTROL_BORDER_RADIUS,
          background: "var(--button-hover-bg)",
          color: "var(--text-primary-color)",
          fontSize: DETAIL_FONT_SIZE,
          fontFamily: "var(--ui-font)"
        }}
      >
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            style={{ background: "var(--island-bg-color)" }}
          >
            {option.label}
          </option>
        ))}
      </select>
    </ToggleRow>
  );
}
