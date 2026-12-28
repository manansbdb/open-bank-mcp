#!/usr/bin/env node
import { createServer as createHttpServer } from "node:http";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { SERVER_NAME, SERVER_VERSION } from "./constants.js";
import { createServer } from "./server.js";
import { envFlag } from "./utils/paths.js";
import { safeLog } from "./utils/redact.js";

function wantsHttp(argv: string[]): boolean {
  return argv.includes("--http") || Boolean(process.env["PORT"] && argv.includes("--http"));
}

function wantsDemo(argv: string[]): boolean {
  return argv.includes("--demo") || envFlag("OPEN_BANK_DEMO");
}

async function startStdio(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  safeLog(`[${SERVER_NAME}] stdio transport ready (v${SERVER_VERSION})`);
}

async function startHttp(): Promise<void> {
  const port = Number.parseInt(process.env["PORT"] ?? "3000", 10);
  const httpServer = createHttpServer(async (req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok", name: SERVER_NAME, version: SERVER_VERSION }));
      return;
    }

    if (!req.url?.startsWith("/mcp")) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not found. Use POST /mcp." }));
      return;
    }

    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });
    req.on("end", () => {
      void (async () => {
        const server = createServer();
        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: undefined,
          enableJsonResponse: true,
        });
        res.on("close", () => {
          void transport.close();
          void server.close();
        });
        try {
          await server.connect(transport);
          const raw = Buffer.concat(chunks).toString("utf8");
          const body = raw.length > 0 ? (JSON.parse(raw) as unknown) : undefined;
          await transport.handleRequest(req, res, body);
        } catch (error) {
          safeLog(`[${SERVER_NAME}] HTTP handler error`);
          if (!res.headersSent) {
            res.writeHead(500, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Internal server error" }));
          }
        }
      })();
    });
  });

  await new Promise<void>((resolve) => {
    httpServer.listen(port, "127.0.0.1", () => {
      safeLog(`[${SERVER_NAME}] Streamable HTTP listening on http://127.0.0.1:${port}/mcp`);
      resolve();
    });
  });
}

async function main(): Promise<void> {
  if (wantsDemo(process.argv)) {
    process.env["OPEN_BANK_DEMO"] = "true";
  }
  if (wantsHttp(process.argv) || process.argv.includes("--http")) {
    await startHttp();
    return;
  }
  await startStdio();
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Failed to start server";
  safeLog(`[${SERVER_NAME}] ${message}`);
  process.exitCode = 1;
});
