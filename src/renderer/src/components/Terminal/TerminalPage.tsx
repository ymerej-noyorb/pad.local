import { useEffect, useRef } from "react";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import type { AgentType, TerminalOutput } from "../../../../shared/types";

declare global {
  interface Window {
    terminalApi: {
      terminalSpawn: (
        id: string,
        shell: string,
        cols: number,
        rows: number
      ) => Promise<TerminalOutput>;
      agentSpawn: (
        id: string,
        agentType: AgentType,
        cols: number,
        rows: number
      ) => Promise<TerminalOutput>;
      devServerSpawn: (id: string, cols: number, rows: number) => Promise<TerminalOutput>;
      terminalWrite: (id: string, data: string) => Promise<void>;
      terminalResize: (id: string, cols: number, rows: number) => Promise<void>;
      onTerminalData: (callback: (id: string, output: TerminalOutput) => void) => () => void;
    };
  }
}

const TERMINAL_FONT_FAMILY = "monospace";
const TERMINAL_FONT_SIZE = 14;
const RESIZE_DEBOUNCE_MS = 50;

// Electron adds this in front of errors thrown by the main process.
const IPC_ERROR_PREFIX_REGEX = /^Error invoking remote method '[^']*': (Error: )?/;

const TEXT = {
  unavailable: (reason: string): string => `Terminal unavailable: ${reason}`
};

export default function TerminalPage(): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const id = params.get("id") ?? "";
    const shell = params.get("shell") ?? "";
    const agentType = params.get("agent") as AgentType | null;

    const xterm = new XTerm({
      fontFamily: TERMINAL_FONT_FAMILY,
      fontSize: TERMINAL_FONT_SIZE,
      cursorBlink: true
    });

    const fitAddon = new FitAddon();
    xterm.loadAddon(fitAddon);
    xterm.open(container);
    fitAddon.fit();

    let writtenEnd = 0;
    // Live output received while the history is on its way.
    let pendingOutputs: TerminalOutput[] | null = [];

    const writeOutput = ({ data, end }: TerminalOutput): void => {
      if (end <= writtenEnd) return; // already part of the history
      xterm.write(data);
      writtenEnd = end;
    };

    const removeDataListener = window.terminalApi.onTerminalData((dataId, output) => {
      if (dataId !== id) return;
      if (pendingOutputs) pendingOutputs.push(output);
      else writeOutput(output);
    });

    const spawn = (): Promise<TerminalOutput> => {
      const { cols, rows } = xterm;
      if (agentType) return window.terminalApi.agentSpawn(id, agentType, cols, rows);
      if (params.has("devServer")) return window.terminalApi.devServerSpawn(id, cols, rows);
      return window.terminalApi.terminalSpawn(id, shell, cols, rows);
    };

    const sendSize = (): void => {
      window.terminalApi.terminalResize(id, xterm.cols, xterm.rows).catch(() => undefined);
    };

    spawn()
      .then((history) => {
        // The panel can reach its final size before the terminal exists to receive it.
        sendSize();
        writtenEnd = history.end;
        xterm.write(history.data, () => {
          // Only now: xterm answers the queries found in the history, and the shell would take
          // these late answers for typed text.
          xterm.onData((data) => {
            window.terminalApi.terminalWrite(id, data).catch(() => undefined);
          });
        });
        pendingOutputs?.forEach(writeOutput);
        pendingOutputs = null;
      })
      .catch((error: Error) => {
        xterm.write(TEXT.unavailable(error.message.replace(IPC_ERROR_PREFIX_REGEX, "")));
      });

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const observer = new ResizeObserver(() => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        fitAddon.fit();
        sendSize();
      }, RESIZE_DEBOUNCE_MS);
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      if (resizeTimer) clearTimeout(resizeTimer);
      removeDataListener();
      xterm.dispose();
    };
  }, []);

  return <div ref={containerRef} style={{ width: "100%", height: "100%" }} />;
}
