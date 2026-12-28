import { useEffect, useRef, useState } from "react";

const PICKER_Z_INDEX = 9999;
const PICKER_BORDER_RADIUS = 8;
const PICKER_PADDING = 6;
const OPTION_HEIGHT = "2.25rem";
const OPTION_PADDING = "0 0.625rem";
const MESSAGE_PADDING = "0.5rem 0.625rem";
const OPTION_BORDER_RADIUS = 6;
const OPTION_FONT_SIZE = "0.9375rem";
const OPTION_FONT_WEIGHT = 400;
const OPTION_ICON_SIZE = 20;
const OPTION_ICON_GAP = "0.75rem";

export interface PickerOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
}

interface PickerProps {
  options: PickerOption[];
  emptyMessage?: string;
  onSelect: (value: string) => void;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLElement | null>;
  positionRef?: React.RefObject<HTMLElement | null>;
}

const MENU_GAP = 8;

export default function Picker({
  options,
  emptyMessage,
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
      {options.length === 0 && emptyMessage && (
        <div
          style={{
            padding: MESSAGE_PADDING,
            color: "var(--text-primary-color)",
            fontSize: OPTION_FONT_SIZE,
            fontFamily: "var(--ui-font)"
          }}
        >
          {emptyMessage}
        </div>
      )}
      {options.map((option) => (
        <PickerRow key={option.value} option={option} onSelect={onSelect} />
      ))}
    </div>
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
