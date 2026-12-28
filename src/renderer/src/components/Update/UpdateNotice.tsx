import { IconX } from "@tabler/icons-react";

const LATEST_RELEASE_URL = "https://github.com/ymerej-noyorb/pad.local/releases/latest";
const BORDER_RADIUS = 8;
const BUTTON_BORDER_RADIUS = 6;
const BUTTON_HEIGHT = "1.75rem";
const FONT_SIZE = "0.875rem";
const ICON_SIZE = 14;
const TABLER_STROKE = 1.5;

const TEXT = {
  available: (version: string) => `pad.local ${version} is available`,
  download: "Download",
  dismiss: "Hide until the next version"
} as const;

export default function UpdateNotice({
  version,
  onDismiss
}: {
  version: string;
  onDismiss: () => void;
}): React.JSX.Element {
  const buttonStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    height: BUTTON_HEIGHT,
    padding: "0 0.5rem",
    border: 0,
    borderRadius: BUTTON_BORDER_RADIUS,
    background: "var(--button-hover-bg)",
    color: "var(--text-primary-color)",
    fontSize: FONT_SIZE,
    fontFamily: "var(--ui-font)",
    cursor: "pointer"
  };

  return (
    <div
      role="status"
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.5rem",
        padding: "0.375rem 0.375rem 0.375rem 0.75rem",
        borderRadius: BORDER_RADIUS,
        background: "var(--island-bg-color)",
        boxShadow: "var(--shadow-island)",
        color: "var(--text-primary-color)",
        fontSize: FONT_SIZE,
        fontFamily: "var(--ui-font)",
        whiteSpace: "nowrap"
      }}
    >
      {TEXT.available(version)}
      <button
        type="button"
        onClick={() => window.api.openExternal(LATEST_RELEASE_URL)}
        style={buttonStyle}
      >
        {TEXT.download}
      </button>
      <button
        type="button"
        title={TEXT.dismiss}
        onClick={onDismiss}
        style={{ ...buttonStyle, background: "transparent" }}
      >
        <IconX size={ICON_SIZE} stroke={TABLER_STROKE} />
      </button>
    </div>
  );
}
