// Stop hook: sends type errors back to Claude so they get fixed before it finishes.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const STDIN_FILE_DESCRIPTOR = 0;
const EXIT_KEEP_WORKING = 2;
const TSCONFIG_FILES = ["tsconfig.node.json", "tsconfig.web.json"];

const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const tscPath = join(projectDir, "node_modules/typescript/bin/tsc");
const hookInput = JSON.parse(readFileSync(STDIN_FILE_DESCRIPTOR, "utf8"));

// stop_hook_active is true when Claude is already continuing because of this hook: avoid a loop.
if (hookInput.stop_hook_active || !existsSync(tscPath)) process.exit(0);

const errors = TSCONFIG_FILES.map((tsconfigFile) =>
  spawnSync(process.execPath, [tscPath, "--noEmit", "-p", tsconfigFile, "--composite", "false"], {
    cwd: projectDir,
    encoding: "utf8"
  })
)
  .filter((result) => result.status !== 0)
  .map((result) => result.stdout || result.stderr);

if (errors.length > 0) {
  console.error(`Type check failed:\n${errors.join("\n")}`);
  process.exit(EXIT_KEEP_WORKING);
}
