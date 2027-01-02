<p align="center">
  <img src="assets/banner.svg" alt="open-bank-mcp-server banner" width="100%" />
</p>

<p align="center">
  <img alt="MIT License" src="https://img.shields.io/badge/license-MIT-green?style=for-the-badge" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge" />
  <img alt="MCP" src="https://img.shields.io/badge/MCP-server-6E56CF?style=for-the-badge" />
  <img alt="Europe + South America" src="https://img.shields.io/badge/coverage-Europe%20%2B%20South%20America-0EA5E9?style=for-the-badge" />
  <img alt="Read-Only" src="https://img.shields.io/badge/access-read--only-F59E0B?style=for-the-badge" />
  <img alt="CI" src="https://img.shields.io/github/actions/workflow/status/manansbdb/open-bank-mcp/ci.yml?branch=main&label=CI&style=for-the-badge" />
</p>

# open-bank-mcp-server

Open-source, MIT-licensed **Model Context Protocol** server for strictly read-only personal finance and banking organisation across **all of Europe** and **all of South America**. The default path is 100% free and offline: local statements plus a built-in demo dataset. Live PSD2 / Open Finance access is optional and bring-your-own-key.

Servidor MCP open-source, licença MIT, para organização de finanças pessoais e banca **somente leitura** em **toda a Europa** e **toda a América do Sul**. O caminho padrão é 100% gratuito e offline: extratos locais e um dataset de demonstração. O acesso live PSD2 / Open Finance é opcional e usa as suas próprias chaves (BYOK).

## What it does / O que faz

**English**

- Reads OFX/QFX, ISO 20022 CAMT.053, SWIFT MT940/STA and CSV exports from major EU and LATAM banks.
- Optionally connects to Enable Banking, GoCardless Bank Account Data, Pluggy and Belvo with your own credentials.
- Normalises multi-currency accounts, balances and transactions.
- Auto-categorises spending with bilingual EN/PT/ES/EU rules, detects recurring bills, tracks budgets, and flags spending spikes.
- Exposes everything through MCP tools and resources for Cursor, Claude Desktop, OpenCode and other MCP clients.

**Português**

- Lê OFX/QFX, ISO 20022 CAMT.053, SWIFT MT940/STA e CSV de bancos europeus e latino-americanos.
- Liga-se opcionalmente a Enable Banking, GoCardless Bank Account Data, Pluggy e Belvo com as suas credenciais.
- Normaliza contas, saldos e movimentos em várias moedas.
- Categoriza gastos com regras bilingues, deteta contas recorrentes, acompanha orçamentos e assinala picos de despesa.
- Expõe tudo através de ferramentas e recursos MCP.

## Architecture

```mermaid
flowchart LR
  accTitle: open-bank-mcp architecture
  accDescr: An MCP client talks to the server over stdio or Streamable HTTP; tools and resources use an analysis engine that reads from local files or bring-your-own-key bank providers.
  Client[MCP client<br/>Cursor / Claude Desktop / OpenCode] -->|stdio or Streamable HTTP| Server[open-bank-mcp-server]
  Server --> Tools[openbank_* tools]
  Server --> Resources[openbank:// resources]
  Tools --> Engine[Categorizer · Recurring · Cashflow · Budgets]
  Engine --> Providers{BankProvider}
  Providers --> Local[local<br/>OFX CAMT.053 MT940 CSV + demo]
  Providers --> EB[enable-banking<br/>PSD2 BYOK]
  Providers --> GC[gocardless<br/>PSD2 BYOK]
  Providers --> PL[pluggy<br/>Open Finance BYOK]
  Providers --> BV[belvo<br/>LATAM BYOK]

  classDef client fill:#0ea5e9,stroke:#0369a1,color:#fff
  classDef core fill:#8b5cf6,stroke:#6d28d9,color:#fff
  classDef prov fill:#f59e0b,stroke:#b45309,color:#111
  classDef local fill:#22c55e,stroke:#15803d,color:#fff
  class Client client
  class Server,Tools,Resources,Engine core
  class Providers,EB,GC,PL,BV prov
  class Local local
```

## Supported countries / Países suportados

### Europe (32)

| Code | Country | Currencies | Live rails / providers |
| --- | --- | --- | --- |
| AT | Austria | EUR | SEPA · Enable Banking · GoCardless · local |
| BE | Belgium | EUR | SEPA · Enable Banking · GoCardless · local |
| BG | Bulgaria | BGN, EUR | SEPA, BISERA · Enable Banking · GoCardless · local |
| HR | Croatia | EUR | SEPA · Enable Banking · GoCardless · local |
| CY | Cyprus | EUR | SEPA · Enable Banking · GoCardless · local |
| CZ | Czechia | CZK, EUR | SEPA, CERTIS · Enable Banking · GoCardless · local |
| DK | Denmark | DKK, EUR | SEPA, Straksclearing · Enable Banking · GoCardless · local |
| EE | Estonia | EUR | SEPA · Enable Banking · GoCardless · local |
| FI | Finland | EUR | SEPA, Siirto · Enable Banking · GoCardless · local |
| FR | France | EUR | SEPA · Enable Banking · GoCardless · local |
| DE | Germany | EUR | SEPA · Enable Banking · GoCardless · local |
| GR | Greece | EUR | SEPA · Enable Banking · GoCardless · local |
| HU | Hungary | HUF, EUR | SEPA, GIRO · Enable Banking · GoCardless · local |
| IE | Ireland | EUR | SEPA · Enable Banking · GoCardless · local |
| IT | Italy | EUR | SEPA · Enable Banking · GoCardless · local |
| LV | Latvia | EUR | SEPA · Enable Banking · GoCardless · local |
| LT | Lithuania | EUR | SEPA · Enable Banking · GoCardless · local |
| LU | Luxembourg | EUR | SEPA · Enable Banking · GoCardless · local |
| MT | Malta | EUR | SEPA · Enable Banking · GoCardless · local |
| NL | Netherlands | EUR | SEPA, iDEAL · Enable Banking · GoCardless · local |
| PL | Poland | PLN, EUR | SEPA, Elixir · Enable Banking · GoCardless · local |
| PT | Portugal | EUR | SEPA, MB WAY · Enable Banking · GoCardless · local |
| RO | Romania | RON, EUR | SEPA, ReGIS · Enable Banking · GoCardless · local |
| SK | Slovakia | EUR | SEPA · Enable Banking · GoCardless · local |
| SI | Slovenia | EUR | SEPA · Enable Banking · GoCardless · local |
| ES | Spain | EUR | SEPA, Bizum · Enable Banking · GoCardless · local |
| SE | Sweden | SEK, EUR | SEPA, Swish · Enable Banking · GoCardless · local |
| NO | Norway | NOK, EUR | SEPA, NICS, Vipps · Enable Banking · GoCardless · local |
| IS | Iceland | ISK, EUR | SEPA · Enable Banking · GoCardless · local |
| LI | Liechtenstein | CHF, EUR | SEPA, SIC · Enable Banking · GoCardless · local |
| GB | United Kingdom | GBP, EUR | Faster Payments, BACS, CHAPS · Enable Banking · GoCardless · local |
| CH | Switzerland | CHF, EUR | SIC, SEPA · Enable Banking · local |

### South America (12)

| Code | Country | Currencies | Live rails / providers |
| --- | --- | --- | --- |
| BR | Brazil | BRL | PIX, TED, Boleto, Open Finance · Pluggy · Belvo · local |
| AR | Argentina | ARS, USD | Transferencias 3.0 · Belvo · local |
| CL | Chile | CLP, USD | TEF · Belvo · local |
| CO | Colombia | COP, USD | ACH, Transfiya · Belvo · Pluggy · local |
| PE | Peru | PEN, USD | CCE, Yape · Belvo · local |
| UY | Uruguay | UYU, USD | SPI · local |
| PY | Paraguay | PYG, USD | SIPAP · local |
| EC | Ecuador | USD | SPI · local |
| BO | Bolivia | BOB, USD | ACH · local |
| VE | Venezuela | VES, USD | SIMF · local |
| GY | Guyana | GYD, USD | ACH · local |
| SR | Suriname | SRD, USD | SWIFT · local |

## Install & Quick Start

### English

```bash
npx open-bank-mcp-server --demo
```

From a clone:

```bash
git clone https://github.com/manansbdb/open-bank-mcp.git
cd open-bank-mcp
npm install
npm run build
OPEN_BANK_DEMO=true node dist/index.js --demo
```

Claude Desktop (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "open-bank": {
      "command": "npx",
      "args": ["-y", "open-bank-mcp-server", "--demo"]
    }
  }
}
```

Cursor (`.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "open-bank": {
      "command": "npx",
      "args": ["-y", "open-bank-mcp-server", "--demo"]
    }
  }
}
```

Local statements:

```bash
export OPEN_BANK_DATA_DIR="$HOME/statements"
npx open-bank-mcp-server
```

Streamable HTTP:

```bash
PORT=3000 npx open-bank-mcp-server --http --demo
```

### Português

```bash
npx open-bank-mcp-server --demo
```

A partir do repositório:

```bash
git clone https://github.com/manansbdb/open-bank-mcp.git
cd open-bank-mcp
npm install
npm run build
OPEN_BANK_DEMO=true node dist/index.js --demo
```

Claude Desktop e Cursor usam o mesmo bloco `mcpServers` acima. Para extratos locais, defina `OPEN_BANK_DATA_DIR`. O modo `--demo` carrega contas de exemplo em EUR, BRL e GBP.

## MCP tools

| Tool | Purpose |
| --- | --- |
| `openbank_list_supported_countries` | Europe + South America coverage |
| `openbank_list_providers` | local / Enable Banking / GoCardless / Pluggy / Belvo |
| `openbank_list_accounts` | Normalised accounts, masked IBANs |
| `openbank_get_balances` | Current balances |
| `openbank_search_transactions` | Filter, search, paginate |
| `openbank_import_statement` | Parse a local statement file |
| `openbank_get_cashflow_summary` | Income, expenses, savings rate, spikes |
| `openbank_detect_recurring` | Subscriptions and upcoming bills |
| `openbank_check_budgets` | Monthly budget utilisation |
| `openbank_export_report` | JSON or Markdown snapshot |

Resources: `openbank://countries`, `openbank://providers`, `openbank://categories`, `openbank://demo/summary`.

## Optional BYOK live providers

Copy `.env.example`. Live providers stay disabled until credentials exist. This server only reads accounts, balances and transactions. It never initiates transfers, payments, Item updates or consent mutations.

- Enable Banking: `ENABLE_BANKING_APP_ID`, `ENABLE_BANKING_PRIVATE_KEY_PATH`, `ENABLE_BANKING_SESSION_IDS`
- GoCardless: `GOCARDLESS_SECRET_ID`, `GOCARDLESS_SECRET_KEY`
- Pluggy: `PLUGGY_CLIENT_ID`, `PLUGGY_CLIENT_SECRET`, `PLUGGY_ITEM_IDS`
- Belvo: `BELVO_SECRET_ID`, `BELVO_SECRET_PASSWORD`, `BELVO_ENV`

## Security & Privacy

**English**

- Strictly read-only banking access. The server never initiates transfers, payments, or account mutations.
- Secrets, tokens and full IBANs are never logged. Account identifiers are masked.
- Local HTTP binds to `127.0.0.1`.
- Demo mode needs no bank connection and no API keys.
- Local-first and GDPR / LGPD friendly: zero telemetry and no external data collection by this project.
- Custom rules and budgets stay on your machine (`OPEN_BANK_RULES_PATH`, `OPEN_BANK_BUDGETS_PATH`).
- See [SECURITY.md](SECURITY.md) for vulnerability disclosure.

**Português**

- Acesso bancário estritamente só de leitura. O servidor nunca inicia transferências, pagamentos ou alterações de conta.
- Segredos, tokens e IBANs completos nunca são registados. Os identificadores são mascarados.
- O HTTP local escuta em `127.0.0.1`.
- O modo demo não precisa de ligação bancária nem de chaves de API.
- Local-first e alinhado com RGPD / LGPD: zero telemetria e nenhuma recolha externa de dados por este projeto.
- Regras e orçamentos personalizados ficam na sua máquina.
- Consulte [SECURITY.md](SECURITY.md) para divulgação responsável de vulnerabilidades.

## Legal, regulatory & trademarks / Aviso legal, regulatório e marcas

**English**

This is an independent open-source project. It is **not affiliated with, endorsed by, or sponsored by** Enable Banking, GoCardless, Pluggy, Belvo, Revolut, AIB, Bank of Ireland, N26, Wise, Nubank, Itaú, Bradesco, Banco do Brasil, Inter, Santander, Millennium BCP, BBVA, Mercado Pago, or any bank or financial institution mentioned in this repository. All trademarks belong to their respective owners.

The software is **strictly read-only**. It is **not financial, tax, or legal advice**. Live access is **BYOK**: you connect only your own accounts, under each provider's terms and under regulated PSD2 / Open Finance consent. You are responsible for complying with those terms and with applicable law.

**Português**

Este é um projeto open-source independente. **Não é afiliado, endossado nem patrocinado** pela Enable Banking, GoCardless, Pluggy, Belvo, Revolut, AIB, Bank of Ireland, N26, Wise, Nubank, Itaú, Bradesco, Banco do Brasil, Inter, Santander, Millennium BCP, BBVA, Mercado Pago, nem por qualquer banco ou instituição financeira mencionada neste repositório. Todas as marcas pertencem aos respetivos titulares.

O software é **estritamente só de leitura**. **Não constitui aconselhamento financeiro, fiscal ou jurídico**. O acesso live é **BYOK**: liga apenas as suas próprias contas, nos termos de cada fornecedor e com consentimento regulado PSD2 / Open Finance. O cumprimento desses termos e da lei aplicável é da sua responsabilidade.

## Development

```bash
npm install
npm run build
npm test
```

See [CONTRIBUTING.md](CONTRIBUTING.md) to add bank/CSV adapters.

## SUPPORT

If this project helps you, you can support development with Bitcoin:

`bc1q0qfnlnxyum9u45stzxe0a7jnhtj4j0usfkqdjw`

## License

MIT. See [LICENSE](LICENSE).
