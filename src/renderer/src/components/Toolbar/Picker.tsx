import { Fragment, useEffect, useRef, useState } from "react";

const PICKER_Z_INDEX = 9999;
const PICKER_BORDER_RADIUS = 8;
const PICKER_PADDING = 6;
const OPTION_HEIGHT = "2.25rem";
const OPTION_PADDING = "0 0.625rem";
const OPTION_BORDER_RADIUS = 6;
const OPTION_FONT_SIZE = "0.9375rem";
const OPTION_FONT_WEIGHT = 400;
const OPTION_ICON_SIZE = 20;
const OPTION_ICON_GAP = "0.75rem";

export interface PickerOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  // Draws a line above the option.
  startsGroup?: boolean;
}

interface PickerProps {
  options: PickerOption[];
  onSelect: (value: string) => void;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLElement | null>;
  positionRef?: React.RefObject<HTMLElement | null>;
}

const MENU_GAP = 8;

export default function Picker({
  options,
  onSelect,
  onClose,
  anchorRef,
  positionRef
}: PickerProps): React.JSX.Element | null {
  const pickerRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ bottom: number; left: number; width: number } | null>(
    null
  );

  useEffect(() => {
    const ref = positionRef ?? anchorRef;
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    setPosition({
      bottom: window.innerHeight - rect.top + MENU_GAP,
      left: rect.left + rect.width / 2,
      width: rect.width
    });
  }, [anchorRef, positionRef]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent): void {
      const target = event.target as Node;
      if (
        pickerRef.current &&
        !pickerRef.current.contains(target) &&
        !anchorRef.current?.contains(target)
      ) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose, anchorRef]);

  if (!position) return null;

  return (
    <div
      ref={pickerRef}
      style={{
        position: "fixed",
        bottom: position.bottom,
        left: position.left,
        transform: "translateX(-50%)",
        width: position.width,
        background: "var(--island-bg-color)",
        borderRadius: PICKER_BORDER_RADIUS,
        boxShadow: "var(--shadow-island)",
        padding: PICKER_PADDING,
        zIndex: PICKER_Z_INDEX
      }}
    >
      <PickerOptions options={options} onSelect={onSelect} />
    </div>
  );
}

export function PickerOptions({
  options,
  onSelect
}: Pick<PickerProps, "options" | "onSelect">): React.JSX.Element {
  return (
    <>
      {options.map((option) => (
        <Fragment key={option.value}>
          {option.startsGroup && (
            <div
              style={{
                height: 1,
                background: "var(--default-border-color, rgba(255,255,255,0.08))",
                margin: `${PICKER_PADDING}px 0`
              }}
            />
          )}
          <PickerRow option={option} onSelect={onSelect} />
        </Fragment>
      ))}
    </>
  );
}

function PickerRow({
  option,
  onSelect
}: {
  option: PickerOption;
  onSelect: (value: string) => void;
}): React.JSX.Element {
  const [hovered, setHovered] = useState(false);

  return (
    <button
      onClick={() => onSelect(option.value)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "flex",
        alignItems: "center",
        gap: OPTION_ICON_GAP,
        width: "100%",
        height: OPTION_HEIGHT,
        padding: OPTION_PADDING,
        borderRadius: OPTION_BORDER_RADIUS,
        border: 0,
        background: hovered ? "var(--button-hover-bg)" : "transparent",
        color: "var(--text-primary-color)",
        fontSize: OPTION_FONT_SIZE,
        fontWeight: OPTION_FONT_WEIGHT,
        fontFamily: "var(--ui-font)",
        textAlign: "left",
        cursor: "pointer"
      }}
    >
      {option.icon && (
        <span
          style={{
            display: "flex",
            alignItems: "center",
            flexShrink: 0,
            width: OPTION_ICON_SIZE,
            height: OPTION_ICON_SIZE
          }}
        >
          {option.icon}
        </span>
      )}
      {option.label}
    </button>
  );
}
