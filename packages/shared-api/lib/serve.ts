import cluster from "node:cluster";
import os from "node:os";

import type { AnyElysia } from "elysia";

import { IS_PRODUCTION } from "../env";

export function serve(
  factory: () => AnyElysia,
  port: number,
  name: string,
  options?: { idleTimeout?: number; workers?: number },
) {
  const workers =
    options?.workers ??
    (IS_PRODUCTION && process.platform === "linux" ? os.availableParallelism() : 1);

  if (workers > 1 && cluster.isPrimary) {
    for (let i = 0; i < workers; i++) cluster.fork();
    return;
  }

  // HTTP/2 shares the port with HTTP/1.1: negotiated via ALPN over TLS, or prior knowledge (h2c)
  // over cleartext. Everything else, including WebSocket upgrades, stays on HTTP/1.1.
  const app = factory().listen({ port, idleTimeout: options?.idleTimeout, http2: true });
  console.log(
    `🐵 ${name} running at ${app.server!.url}${workers > 1 ? ` (worker ${process.pid})` : ""}`,
  );
}
