import { dialog, session } from "electron";
import type { BrowserWindow } from "electron";
import { AI_PROVIDERS } from "../shared/aiProviders";

const ALLOW_BUTTON_INDEX = 0;
const BLOCK_BUTTON_INDEX = 1;

const TEXT = {
  allow: "Allow",
  block: "Block",
  request: (origin: string, resource: string) => `${origin} wants to ${resource}.`,
  remembered: "Your choice applies to this site until pad.local is closed."
} as const;

// Features that give a site nothing sensitive.
const HARMLESS_PERMISSIONS = new Set([
  "automatic-fullscreen",
  "background-sync",
  "clipboard-sanitized-write",
  "fullscreen",
  "keyboardLock",
  "mediaKeySystem",
  "persistent-storage",
  "pointerLock",
  "screen-wake-lock",
  "sensors",
  "speaker-selection",
  "storage-access",
  "top-level-storage-access"
]);

// Permissions the user is asked about. Anything listed neither here nor above is refused.
const RESOURCES_BY_PERMISSION: Partial<Record<string, string>> = {
  "clipboard-read": "read your clipboard",
  "deprecated-sync-clipboard-read": "read your clipboard",
  geolocation: "know your location",
  "geolocation-approximate": "know your location",
  "local-network": "reach your local network and this computer",
  "local-network-access": "reach your local network and this computer",
  "loopback-network": "reach your local network and this computer",
  midi: "use your MIDI devices",
  midiSysex: "use your MIDI devices",
  notifications: "send you notifications",
  openExternal: "open another application"
};
const RESOURCES_BY_MEDIA_TYPE: Partial<Record<string, string>> = {
  audio: "use your microphone",
  video: "use your camera"
};

function getOrigin(url: string | undefined): string | null {
  try {
    const { origin } = new URL(url ?? "");
    return origin === "null" ? null : origin;
  } catch {
    return null;
  }
}

function getResources(permission: string, mediaTypes: string[]): string[] {
  const resources =
    permission === "media"
      ? mediaTypes.map((mediaType) => RESOURCES_BY_MEDIA_TYPE[mediaType])
      : [RESOURCES_BY_PERMISSION[permission]];
  return resources.filter((resource) => resource !== undefined);
}

// Electron grants every permission by default. Each session keeps its own answers.
function askBeforeGranting(panelSession: Electron.Session, mainWindow: BrowserWindow): void {
  const answers = new Map<string, boolean>();
  const pendingQuestions = new Map<string, Promise<boolean>>();
  const getKey = (origin: string, resource: string): string => `${origin} ${resource}`;

  async function ask(origin: string, resource: string): Promise<boolean> {
    if (mainWindow.isDestroyed()) return false;
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: "question",
      message: TEXT.request(origin, resource),
      detail: TEXT.remembered,
      buttons: [TEXT.allow, TEXT.block],
      defaultId: BLOCK_BUTTON_INDEX,
      cancelId: BLOCK_BUTTON_INDEX,
      noLink: true
    });
    return response === ALLOW_BUTTON_INDEX;
  }

  // A site can repeat its request while the question is still on screen: ask only once.
  function isAllowed(origin: string, resource: string): Promise<boolean> {
    const key = getKey(origin, resource);
    const answer = answers.get(key);
    if (answer !== undefined) return Promise.resolve(answer);
    let question = pendingQuestions.get(key);
    if (!question) {
      question = ask(origin, resource)
        .then((allowed) => {
          answers.set(key, allowed);
          return allowed;
        })
        .finally(() => pendingQuestions.delete(key));
      pendingQuestions.set(key, question);
    }
    return question;
  }

  async function areAllAllowed(origin: string | null, resources: string[]): Promise<boolean> {
    if (!origin || resources.length === 0) return false;
    for (const resource of resources) {
      if (!(await isAllowed(origin, resource))) return false;
    }
    return true;
  }

  panelSession.setPermissionRequestHandler((_webContents, permission, callback, details) => {
    if (HARMLESS_PERMISSIONS.has(permission)) {
      callback(true);
      return;
    }
    const mediaTypes = "mediaTypes" in details ? (details.mediaTypes ?? []) : [];
    areAllAllowed(getOrigin(details.requestingUrl), getResources(permission, mediaTypes))
      .then(callback)
      .catch(() => callback(false));
  });

  // Synchronous, so it can only report the answers already given.
  panelSession.setPermissionCheckHandler((_webContents, permission, requestingOrigin, details) => {
    if (HARMLESS_PERMISSIONS.has(permission)) return true;
    const origin = getOrigin(requestingOrigin || details.securityOrigin);
    const resources = getResources(permission, details.mediaType ? [details.mediaType] : []);
    return (
      origin !== null &&
      resources.length > 0 &&
      resources.every((resource) => answers.get(getKey(origin, resource)) === true)
    );
  });
}

export function protectPanelPermissions(mainWindow: BrowserWindow): void {
  const partitions = [
    "persist:browser",
    ...AI_PROVIDERS.map((provider) => `persist:ai-${provider.id}`)
  ];
  partitions.forEach((partition) =>
    askBeforeGranting(session.fromPartition(partition), mainWindow)
  );
}
