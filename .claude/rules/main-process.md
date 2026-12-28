---
paths:
  - "src/main/**"
  - "src/preload/**"
---

# Main process pitfalls

- **Terminals and editor servers outlive their panels.** Panels unmount on workspace switches and Excalidraw re-renders, then reuse the running session. Only `before-quit` stops them (`killAllTerminals()`, `stopAllEditors()`).
- **Never kill a PTY reactively.** On Windows, killing a ConPTY propagates `STATUS_CONTROL_C_EXIT` to PTYs spawned shortly after in the same console group.
- **Terminal working directory** is tracked by parsing OSC 7 sequences in `terminal/index.ts` and persisted by `terminal/state.ts`. By default, bash, PowerShell and cmd do not emit OSC 7, so they start from the workspace folder, or the home directory if there is none.
- **On Windows, start agents by their full path** (`agents.ts`). cmd looks in the current folder first, so a project could otherwise provide its own `claude.cmd`.
- **Do not work around the VS Code 1.119–1.120 `serve-web` bug in code.** Document it only.
- **Validate renderer input in the IPC handler** before it reaches a process spawn, a file path or `shell.openExternal`.
- **Event listeners exposed by the preload** return a function that removes only their own handler (`removeListener`, never `removeAllListeners`).
