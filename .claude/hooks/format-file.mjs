// PostToolUse hook: runs Prettier on the file Claude just wrote or edited.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";

const STDIN_FILE_DESCRIPTOR = 0;
const EXIT_REPORT_TO_CLAUDE = 2;

const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const prettierPath = join(projectDir, "node_modules/prettier/bin/prettier.cjs");
const filePath = JSON.parse(readFileSync(STDIN_FILE_DESCRIPTOR, "utf8")).tool_input?.file_path;

if (!filePath || !existsSync(filePath) || !existsSync(prettierPath)) process.exit(0);

const relativePath = relative(projectDir, filePath);
if (relativePath.startsWith("..") || isAbsolute(relativePath)) process.exit(0);

const result = spawnSync(
  process.execPath,
  [prettierPath, "--write", "--ignore-unknown", relativePath],
  { cwd: projectDir, encoding: "utf8" }
);

if (result.status !== 0) {
  console.error(result.stderr || result.stdout);
  process.exit(EXIT_REPORT_TO_CLAUDE);
}
