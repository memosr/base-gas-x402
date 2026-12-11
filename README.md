# base-gas-x402

[![Verified owner](https://agenteconomy.report/s/base-gas-x402-production.up.railway.app.verified.svg)](https://agenteconomy.report/s/base-gas-x402-production.up.railway.app) [![Agent Economy Report rating](https://agenteconomy.report/s/base-gas-x402-production.up.railway.app.svg)](https://agenteconomy.report/s/base-gas-x402-production.up.railway.app)

A pay-per-call HTTP API that serves **live Base mainnet gas data**, gated with
the [x402](https://x402.org) payment protocol. Calls cost **$0.002 to $0.02
USDC** on Base mainnet, settled through the Coinbase CDP production
facilitator. No API keys, accounts, or subscriptions for callers, just an
on-chain micropayment per request.

## What's new (October 2026)

- **Ready-to-sign fees.** `/gas` returns `suggestedFees`: `maxFeePerGas` and
  `maxPriorityFeePerGas` per tier, in wei, ready to pass to a wallet or viem.
- **Never charged for a failure.** Payment settles only after a successful
  response; a request that ends in 4xx or 5xx is not charged. The unpaid 402
  now says so in its body, with the price and how to pay.
- **More ways in.** An MCP server (`base-gas-mcp`), an agent skill, and an
  elizaOS plugin (`@memosr/plugin-base-gas`), all with a fixed payee and a
  per-call spend cap.
- **`/gas` is $0.002.**

## Trust and reliability

- **Who runs it.** Built and operated by one developer,
  [@memosr](https://github.com/memosr). The code is MIT licensed and is
  exactly what runs in production.
- **Where the money goes.** Every payment settles in USDC on Base to
  `0x0D083590c048A243e24a75E3a7C968145DE25B44`, through the Coinbase CDP
  facilitator. The address is in every 402 challenge and never changes per
  request.
- **Failed calls are free.** If the handler answers 4xx or 5xx (bad input, an
  RPC outage), the payment is cancelled before settlement.
- **Independent uptime record.** [Agent Economy Report](https://agenteconomy.report/s/base-gas-x402-production.up.railway.app)
  probes the service daily and publishes uptime, payers and settlement. The
  free `GET /health` reports live status and history coverage.
- **Where the data comes from.** Base mainnet RPC reads (`eth_feeHistory`,
  `eth_gasPrice`, latest block) and the Chainlink ETH/USD feed on Base. Nothing
  is estimated by a model. RPCs fail over in order; the answering one is named
  in `rpcSource`.
- **Problems.** Open an issue at
  [github.com/memosr/base-gas-x402/issues](https://github.com/memosr/base-gas-x402/issues).
  Security reports: see [SECURITY.md](SECURITY.md).

## How it works

| Route | Price | What it returns |
| --- | --- | --- |
| `GET /gas` | $0.002 | Live Base gas: base fee, priority tiers, cost estimate for any `gasLimit` |
| `GET /gas/compare` | $0.01 | Live gas cost across Base, OP Mainnet, Arbitrum One and Ethereum, cheapest first |
| `GET /gas/history` | $0.01 | Gas time series, min/max/avg/median and a cheap/normal/expensive/flat verdict |
| `GET /gas/cheapest-window` | $0.02 | Hour-of-day averages in UTC and whether timing saves anything |
| `GET /gas/advice` | $0.003 | Send now or wait, with the USD cost and ready-to-sign fees for any `gasLimit` |
| `GET /health` | free | Status and how much gas history has been collected |
| `GET /info` | free | All routes and prices as JSON |
| `GET /openapi.json` | free | OpenAPI 3.1 discovery document |

All paid routes settle in USDC on Base mainnet (`eip155:8453`). Prices are set
with environment variables (see `.env.example`).

`GET /gas` follows the standard x402 flow:

1. A request without payment receives **HTTP 402 Payment Required** with a
   `payment-required` header describing the price, network, asset, and
   `payTo` address.
2. The client signs an EIP-712 payment authorization and retries with a
   `PAYMENT-SIGNATURE` header (`X-PAYMENT` on x402 v1 clients).
3. Payment is verified and settled on Base mainnet through the **Coinbase CDP
   production facilitator** (`https://api.cdp.coinbase.com/platform/v2/x402`).
   On success, the server returns **HTTP 200** with the gas data and a
   `PAYMENT-RESPONSE` settlement receipt header.
4. A client sending more than 60 paid requests a minute gets **HTTP 429**
   before the paywall runs, so nothing is charged. Requests without payment
   are never limited.

The paywall middleware runs before the handler, so gas data is only fetched
after a valid payment clears. The resource also publishes x402 Bazaar
discovery metadata so agents can find and consume it automatically.

## Live demo

A live instance is deployed at:

**https://base-gas-x402-production.up.railway.app**

```bash
# Free: routes, prices and history coverage
curl https://base-gas-x402-production.up.railway.app/info
curl https://base-gas-x402-production.up.railway.app/health

# Paid gas endpoint (returns HTTP 402 without payment)
curl -i https://base-gas-x402-production.up.railway.app/gas
```

On Railway, `railway.json` starts `node` directly instead of `npm start`, so no npm wrapper stays resident (~55 MB saved); `--max-semi-space-size=1` shrinks V8's young generation and `--max-old-space-size=96` caps the heap at 96 MB.

## curl example: the 402 challenge

Calling the paid endpoint without payment returns a `402` and the payment
requirements in the `payment-required` header (base64-encoded, truncated below):

```bash
curl -i https://base-gas-x402-production.up.railway.app/gas
```

```http
HTTP/2 402
content-type: application/json; charset=utf-8
payment-required: eyJ4NDAyVmVyc2lvbiI6MiwiZXJyb3IiOiJQYXltZW50IHJlcXVpcmVk... (truncated)
x-powered-by: Express

{}
```

Decoding the `payment-required` header reveals the accepted payment terms:

```json
{
  "x402Version": 2,
  "error": "Payment required",
  "accepts": [
    {
      "scheme": "exact",
      "network": "eip155:8453",
      "amount": "2000",
      "asset": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      "payTo": "0x0D083590c048A243e24a75E3a7C968145DE25B44",
      "maxTimeoutSeconds": 300,
      "extra": { "name": "USD Coin", "version": "2" }
    }
  ]
}
```

`amount` is in atomic USDC units (USDC has 6 decimals), so `2000` = $0.002.

## Response: `GET /gas`

After a successful payment, `/gas` returns live, on-chain Base mainnet gas
data read directly from the network (nothing is fabricated):

```json
{
  "chain": "base-mainnet",
  "chainId": 8453,
  "rpcSource": "mainnet.base.org",
  "blockNumber": "12345678",
  "units": { "fees": "gwei", "cost": "gwei + ETH + USD" },
  "baseFeePerGas": "0.012",
  "priorityFeePerGas": {
    "low": "0.001",
    "medium": "0.002",
    "high": "0.004"
  },
  "gasPrice": "0.014",
  "estimatedTransferCost": {
    "gasLimit": 21000,
    "basis": "baseFee + medium priority fee",
    "gwei": "294",
    "eth": "0.000000294",
    "usd": "0.0007791"
  },
  "suggestedFees": {
    "unit": "wei",
    "basis": "maxFeePerGas = 2 x baseFee + maxPriorityFeePerGas; you pay baseFee + priority, the rest is a ceiling",
    "low": { "maxFeePerGas": "25000000", "maxPriorityFeePerGas": "1000000" },
    "medium": { "maxFeePerGas": "26000000", "maxPriorityFeePerGas": "2000000" },
    "high": { "maxFeePerGas": "28000000", "maxPriorityFeePerGas": "4000000" }
  },
  "ethUsd": {
    "price": "2650.12",
    "source": "chainlink-eth-usd-base",
    "updatedAt": "2026-06-21T23:58:00.000Z"
  },
  "fetchedAt": "2026-06-22T00:00:00.000Z"
}
```

### Field reference

| Field | Description |
| --- | --- |
| `chain` | Chain name (`base-mainnet`). |
| `chainId` | EVM chain ID (`8453`). |
| `rpcSource` | Hostname of the RPC that answered (never the full URL, which may carry a provider key). Differs from the primary while it is failing over to a fallback. |
| `blockNumber` | Latest block number used for the reading. |
| `units` | Unit hints: fees are in **gwei**, cost is in gwei, ETH and USD. |
| `baseFeePerGas` | Current block base fee, in gwei. |
| `priorityFeePerGas.low` / `.medium` / `.high` | Priority fee tiers in gwei, derived from the 25th / 50th / 90th reward percentiles averaged over the last 10 blocks. |
| `gasPrice` | Network gas price (`eth_gasPrice`), in gwei. |
| `estimatedTransferCost.gasLimit` | Gas units priced (default `21000`, a plain ETH transfer; set with `?gasLimit=`). |
| `estimatedTransferCost.basis` | How the estimate is computed (`baseFee + medium priority fee`). |
| `estimatedTransferCost.gwei` | Estimated transfer cost in gwei. |
| `estimatedTransferCost.eth` | Estimated transfer cost in ETH. |
| `estimatedTransferCost.usd` | Estimated cost in US dollars (4 significant digits). `null` if the price feed is unavailable. |
| `suggestedFees` | `maxFeePerGas` / `maxPriorityFeePerGas` per tier, in wei, ready to pass to a wallet or viem `sendTransaction`. `maxFeePerGas` is 2 x base fee + priority: a ceiling, not the price. |
| `ethUsd` | ETH/USD price behind the USD figure, read on-chain from the Chainlink ETH/USD feed on Base. `null` if unavailable or stale (older than 2 hours). |

The estimate covers L2 execution gas only. Base also charges an L1 data fee;
measured in October 2026 it was under 1% of the total for a transfer, an
ERC-20 transfer and a swap-sized transaction, so it is left out.
| `fetchedAt` | ISO-8601 timestamp of the reading. |

## Buyer example

`src/buyer.js` is a complete x402 client that pays the live `/gas` endpoint and
prints the result. Run it with:

```bash
npm run buyer
```

It performs the full payment flow:

1. **Probe**: `GET /gas` without payment and shows the `402` challenge and the
   advertised payment requirements.
2. **Pay**: wraps `fetch` with x402, transparently signs an EIP-712
   authorization with the buyer's key, retries with the `PAYMENT-SIGNATURE`
   header, and prints the `200` gas data plus the settlement receipt (tx hash,
   payer, settled amount) from the `PAYMENT-RESPONSE` header.

> [!WARNING]
> The buyer requires `BUYER_PRIVATE_KEY`: a **funded Base mainnet private key
> holding USDC**. **Every run spends a real $0.002 USDC on-chain.** The key is
> read only from the environment and is never logged or printed; only the
> derived public address is shown. Never commit a real key.

By default the buyer targets the live deployment. Override it with `TARGET_URL`
(e.g. point it at your local server).

## Run locally

### 1. Install

```bash
npm install
```

### 2. Configure environment

Copy `.env.example` to `.env` and fill in the values:

| Variable | Required | Description |
| --- | --- | --- |
| `PAY_TO_ADDRESS` | Yes | Base mainnet address that receives payments. |
| `CDP_API_KEY_ID` | Yes | Coinbase CDP API key ID (production facilitator). |
| `CDP_API_KEY_SECRET` | Yes | Coinbase CDP API key secret. |
| `BASE_MAINNET_RPC_URL` | No | Primary Base mainnet RPC (defaults to `https://mainnet.base.org`). |
| `BASE_MAINNET_RPC_FALLBACK_URLS` | No | Comma-separated RPCs tried when the primary fails (defaults to mainnet.base.org and publicnode). |
| `OPTIMISM_RPC_URL`, `ARBITRUM_RPC_URL`, `ETHEREUM_RPC_URL` | No | Put first in that chain's fallback list for `/gas/compare`. |
| `GAS_PRICE_USD`, `COMPARE_PRICE_USD`, `HISTORY_PRICE_USD`, `WINDOW_PRICE_USD`, `ADVICE_PRICE_USD` | No | Per-route prices in USD. |
| `RPC_CACHE_MS` | No | How long one RPC read is shared between callers (default `2000`, `0` disables). |
| `RATE_LIMIT_PAID_PER_MIN` | No | Paid requests per client per minute (default `60`, `0` disables). |
| `HISTORY_SAMPLE_INTERVAL_MS` | No | Gas sampling interval (default `300000`, 10s to 1h). |
| `HISTORY_RETENTION_HOURS` | No | History kept, and the max `hours` callers can ask for (default `168`, 1 to 720). |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | No | Make history survive redeploys. Without them it is memory only. |
| `BUILDER_CODE` | No | Base Builder Code advertised for payment attribution. |
| `PORT` | No | Server port (defaults to `4021`). |

The server refuses to start if `PAY_TO_ADDRESS` is not a valid address or a
numeric setting is out of range, so a typo fails loudly instead of quietly.

The CDP API key is required because the production (mainnet) facilitator signs
each verify/settle request. Create a **Secret API Key** at
[portal.cdp.coinbase.com](https://portal.cdp.coinbase.com/).

### 3. Start

```bash
npm start
# base-gas-x402 listening on http://localhost:4021
```

The server logs the free and paid routes once it's listening.

## Environment & security

- `.env` is **never committed**: it is listed in `.gitignore`.
- The **CDP API key secret** and the **buyer private key** are secrets. Keep
  them out of source control and out of logs.
- The buyer reads `BUYER_PRIVATE_KEY` from the environment only and never echoes
  the key value.

## Tech

- **Runtime:** Node.js (ESM)
- **Server:** [Express](https://expressjs.com/) 5
- **Payments:** [`@x402/express`](https://www.npmjs.com/package/@x402/express),
  [`@x402/core`](https://www.npmjs.com/package/@x402/core),
  [`@x402/evm`](https://www.npmjs.com/package/@x402/evm),
  [`@x402/extensions`](https://www.npmjs.com/package/@x402/extensions) (Bazaar
  discovery), [`@x402/fetch`](https://www.npmjs.com/package/@x402/fetch) (buyer),
  and the [`@coinbase/x402`](https://www.npmjs.com/package/@coinbase/x402) CDP
  facilitator config
- **Chain access:** [viem](https://viem.sh/) reading Base mainnet
- **Payment asset:** USDC on Base mainnet:
  `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`

## What is x402?

x402 is an open protocol that revives the HTTP `402 Payment Required` status
code to enable per-request payments, letting clients (including autonomous
agents) pay for API calls with stablecoins, no accounts or API keys needed.
Learn more at [x402.org](https://x402.org) and the
[Coinbase CDP docs](https://docs.cdp.coinbase.com/).

## License

[MIT](./LICENSE) © memosr
