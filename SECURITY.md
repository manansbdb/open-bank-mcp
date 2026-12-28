# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 1.x | Yes |

## Reporting a vulnerability

Please report security issues privately through GitHub Security Advisories for this repository:

https://github.com/manansbdb/open-bank-mcp/security/advisories/new

If advisory reporting is unavailable, open a GitHub issue that describes the impact **without** including secrets, tokens, IBANs, account numbers, or personal financial data.

Do not attach real bank statements, API keys, private keys, or session identifiers to public issues.

## Read-only guarantee

`open-bank-mcp-server` is strictly read-only:

- It never initiates transfers, payments, standing orders, or refunds.
- It never creates, updates, or deletes bank consents, Pluggy Items, Belvo links, or GoCardless requisitions.
- Live providers use bring-your-own-key (BYOK) credentials supplied by the operator.
- Local statement import writes only to a local cache on the operator's machine.

## Secrets, tokens, and IBANs

The server is designed to:

- Never log API secrets, client secrets, JWTs, refresh tokens, or API keys.
- Never log full IBANs or full account numbers. Identifiers returned to MCP clients are masked.
- Bind the optional HTTP transport to `127.0.0.1`.
- Keep categorisation rules, budgets, and imported statements on the local machine.

If you believe a log path, error message, or tool response leaked a secret or a full IBAN, treat that as a security issue and report it using the process above.

## Scope notes

This project does not operate a hosted banking service and does not collect telemetry. Users who enable live providers remain responsible for complying with each provider's terms and with applicable PSD2 / Open Finance consent rules.
