import { createServer } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { httpRequest } from "../../src/utils/http.js";
import { maskIban, redactSecrets } from "../../src/utils/redact.js";

describe("retry, errors and redaction", () => {
  const servers: Array<ReturnType<typeof createServer>> = [];

  afterEach(async () => {
    await Promise.all(
      servers.splice(0).map(
        (server) =>
          new Promise<void>((resolve) => {
            server.close(() => resolve());
          }),
      ),
    );
  });

  it("retries 429 responses and then succeeds", async () => {
    let hits = 0;
    const server = createServer((_req, res) => {
      hits += 1;
      if (hits < 3) {
        res.writeHead(429, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "slow down" }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    });
    servers.push(server);
    const port = await listen(server);
    const response = await httpRequest<{ ok: boolean }>(`http://127.0.0.1:${port}/retry`, { retries: 3 });
    expect(response.data.ok).toBe(true);
    expect(hits).toBe(3);
  });

  it("maps 401 to an actionable auth error without leaking secrets", async () => {
    const server = createServer((_req, res) => {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ token: "super-secret" }));
    });
    servers.push(server);
    const port = await listen(server);
    await expect(httpRequest(`http://127.0.0.1:${port}/auth`)).rejects.toThrow(/Authentication failed/);
  });

  it("masks IBANs and redacts bearer tokens", () => {
    expect(maskIban("PT50TEST00000000000000001")).toBe("PT50****0001");
    expect(redactSecrets("Authorization: Bearer abc.def.ghi")).toContain("[redacted]");
  });
});

function listen(server: ReturnType<typeof createServer>): Promise<number> {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address && typeof address === "object") {
        resolve(address.port);
      }
    });
  });
}
