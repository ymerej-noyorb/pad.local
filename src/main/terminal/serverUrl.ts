import { isPortListening } from "../ports";

const RECENT_OUTPUT_MAX_CHARS = 2000;
const LISTENING_CHECK_INTERVAL_MS = 250;
const LISTENING_TIMEOUT_MS = 30_000;

// eslint-disable-next-line no-control-regex
const COLOR_REGEX = /\x1b\[[\d;:]*m/g;
// Other sequences move the cursor, so they separate words.
// eslint-disable-next-line no-control-regex
const CONTROL_REGEX = /\x1b(?:\][^\x07\x1b]*(?:\x07|\x1b\\)|\[[\d;?]*[ -/]*[@-~])/g;
// The space at the end proves that the address was received entirely. So does a closing bracket:
// Laravel prints [http://127.0.0.1:8000].
const SERVER_URL_REGEX =
  /(https?):\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]):(\d{1,5})(\/[^\s\]]*)?(?=[\s\]])/;

async function waitUntilListening(port: number): Promise<void> {
  const deadline = Date.now() + LISTENING_TIMEOUT_MS;
  while (Date.now() < deadline && !(await isPortListening(port))) {
    await new Promise((resolve) => setTimeout(resolve, LISTENING_CHECK_INTERVAL_MS));
  }
}

// Reads the output of a development server and reports its address once, when it answers.
export function createServerUrlDetector(onFound: (url: string) => void): (data: string) => void {
  let recentOutput = "";
  let isFound = false;

  return (data) => {
    if (isFound) return;
    recentOutput = (recentOutput + data).slice(-RECENT_OUTPUT_MAX_CHARS);
    const text = recentOutput.replace(COLOR_REGEX, "").replace(CONTROL_REGEX, " ");
    const match = SERVER_URL_REGEX.exec(text);
    if (!match) return;
    isFound = true;
    const [, protocol, port, path = "/"] = match;
    waitUntilListening(Number(port)).then(() => onFound(`${protocol}://localhost:${port}${path}`));
  };
}
