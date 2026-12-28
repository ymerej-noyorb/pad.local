const { mkdirSync, writeFileSync } = require("fs");
const { join } = require("path");

// Inject portable markers into the Windows app output directory.
// Both the zip (portable) and nsis (installer) targets use this same output,
// so the markers end up in both. installer.nsh deletes them after installing: an installed
// copy must never keep its data in the install folder, which every update deletes.
exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== "win32") return;
  mkdirSync(join(context.appOutDir, "padlocal-data"), { recursive: true });
  writeFileSync(join(context.appOutDir, ".portable"), "");
};
