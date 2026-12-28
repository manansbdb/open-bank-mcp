import { CHARACTER_LIMIT } from "../constants.js";
import { toActionableMessage } from "./errors.js";
import { redactSecrets } from "./redact.js";

export interface ToolResult {
  [key: string]: unknown;
  content: Array<{ type: "text"; text: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

export function toolSuccess(data: Record<string, unknown>): ToolResult {
  const serialized = JSON.stringify(data, null, 2);
  if (serialized.length <= CHARACTER_LIMIT) {
    return {
      content: [{ type: "text", text: serialized }],
      structuredContent: data,
    };
  }

  const truncated: Record<string, unknown> = {
    ...data,
    truncated: true,
    truncation_message:
      "Response exceeded 25,000 characters. Narrow filters or use limit/offset pagination to retrieve the remaining rows.",
  };

  if (Array.isArray(data["items"])) {
    const items = data["items"] as unknown[];
    truncated["items"] = items.slice(0, Math.max(1, Math.floor(items.length / 2)));
    truncated["count"] = (truncated["items"] as unknown[]).length;
    truncated["has_more"] = true;
  }

  const text = JSON.stringify(truncated, null, 2).slice(0, CHARACTER_LIMIT);
  return {
    content: [{ type: "text", text }],
    structuredContent: truncated,
  };
}

export function toolError(error: unknown): ToolResult {
  const message = redactSecrets(toActionableMessage(error));
  return {
    isError: true,
    content: [{ type: "text", text: `Error: ${message}` }],
  };
}
