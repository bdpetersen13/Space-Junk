import { once } from "node:events";
import { createServer, type IncomingHttpHeaders } from "node:http";
import { sources, type Reply } from "./sources";

type UpstreamRequest = {
  method: string;
  url: URL;
  headers: IncomingHttpHeaders;
};

export async function startMockUpstream() {
  const overrides = new Map<string, Reply>();
  const log: UpstreamRequest[] = [];
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", origin);
    log.push({ method: request.method ?? "GET", url, headers: request.headers });
    const source = sources.find(({ prefix }) => url.pathname.startsWith(prefix));
    if (!source) {
      response.writeHead(404).end();
      return;
    }
    const override = overrides.get(source.prefix) ?? source.defaultReply;
    const reply = typeof override === "function" ? override(url) : override;
    if (reply === "disconnect") {
      request.socket.destroy();
      return;
    }
    response.writeHead(reply.status ?? 200, { "Content-Type": "application/json", ...reply.headers })
      .end(reply.body);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Mock upstream has no TCP address.");
  const origin = `http://127.0.0.1:${address.port}`;

  return {
    origin,
    reply(prefix: string, reply: Reply) {
      if (!sources.some((source) => source.prefix === prefix)) {
        throw new Error(`Unregistered mock source: ${prefix}`);
      }
      overrides.set(prefix, reply);
    },
    requests(prefix: string) {
      return log.filter(({ url }) => url.pathname.startsWith(prefix));
    },
    close() {
      return new Promise<void>((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
        server.closeAllConnections();
      });
    },
  };
}
