// node-pty is published with its macOS helper missing the executable permission, so no terminal
// can start. Restore it after each install; packaged apps copy the file with its permissions.
import { chmodSync, existsSync } from "fs";

const HELPER_PATHS = ["arm64", "x64"].map(
  (arch) => `node_modules/node-pty/prebuilds/darwin-${arch}/spawn-helper`
);
const EXECUTABLE_MODE = 0o755;

if (process.platform === "darwin") {
  HELPER_PATHS.filter((path) => existsSync(path)).forEach((path) =>
    chmodSync(path, EXECUTABLE_MODE)
  );
}
