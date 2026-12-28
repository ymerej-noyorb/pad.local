import { connect } from "net";

const PORT_CHECK_TIMEOUT_MS = 300;
const LOOPBACK_HOSTS = ["127.0.0.1", "::1"];

// Connecting detects any listener, whatever address it is bound to. Windows is slow to report
// a closed port, hence the timeout: a local listener answers almost instantly.
function isHostListening(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host, port });
    const finish = (listening: boolean): void => {
      socket.destroy();
      resolve(listening);
    };
    socket.setTimeout(PORT_CHECK_TIMEOUT_MS, () => finish(false));
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
  });
}

export async function isPortListening(port: number): Promise<boolean> {
  const listening = await Promise.all(LOOPBACK_HOSTS.map((host) => isHostListening(host, port)));
  return listening.includes(true);
}
