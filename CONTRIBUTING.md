# Contributing

Thank you for helping improve `open-bank-mcp-server`.

## Development setup

```bash
git clone https://github.com/manansbdb/open-bank-mcp.git
cd open-bank-mcp
npm install
npm run build
npm test
```

Use Node.js 20 or newer for development and tests. Keep TypeScript `strict` mode passing and do not introduce `any`.

## How to add a bank or CSV adapter

1. Add a header profile in `src/parsers/csv.ts` when the bank exports a stable CSV layout.
2. Keep a generic column-mapping fallback for unknown files.
3. Add a fixture under `tests/fixtures/` that uses **synthetic** account identifiers only. Do not commit real IBANs, emails, tokens, or personal statements.
4. Extend `tests/unit/parsers.test.ts` so the new layout is detected and amounts/dates parse correctly.
5. If the source is a new live aggregator, implement the `BankProvider` interface in `src/providers/` and register it in `src/providers/registry.ts`.
6. Live adapters must remain **read-only**. Do not add payment initiation, consent creation, or account mutation calls.

## Tests

```bash
npm run build
npm test
```

Pull requests should keep `npm run build` and `npm test` green. CI runs the same commands on Node 20, 22, and 24.

## Security and privacy rules for contributions

- Never commit secrets, `.env` files, private keys, or real financial data.
- Never log tokens, secrets, or full IBANs.
- Demo and test data must stay fictional.

## License of contributions

By submitting a contribution, you agree that it is licensed under the MIT License in [`LICENSE`](LICENSE), with copyright held by `manansbdb` and contributors as applicable. You confirm that you have the right to submit the work under those terms.
