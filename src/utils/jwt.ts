import { createSign } from "node:crypto";

function base64Url(input: Buffer | string): string {
  const buffer = typeof input === "string" ? Buffer.from(input) : input;
  return buffer.toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

export function signRs256Jwt(privateKeyPem: string, payload: Record<string, string | number>, kid: string): string {
  const header = { typ: "JWT", alg: "RS256", kid };
  const encodedHeader = base64Url(JSON.stringify(header));
  const encodedPayload = base64Url(JSON.stringify(payload));
  const signer = createSign("RSA-SHA256");
  signer.update(`${encodedHeader}.${encodedPayload}`);
  signer.end();
  const signature = signer.sign(privateKeyPem);
  return `${encodedHeader}.${encodedPayload}.${base64Url(signature)}`;
}
