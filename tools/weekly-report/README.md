# Weekly Base gas report

Builds one chart and one post (under 280 characters) from the last 7 days of Base gas, ready to share on X.

```bash
cd tools/weekly-report
npm install
npm run report
```

It buys the data from the live API over x402: `/gas/history?hours=168` ($0.01) and `/gas?gasLimit=180000` ($0.002) for the ETH/USD price. The wallet key comes from `BUYER_PRIVATE_KEY` in this folder's `.env` or the repo root `.env`. Payments above $0.05 are refused before signing.

Output in `out/`:

- `report-<date>.png`: 1200x675 chart, the floor and the biggest spike marked
- `report-<date>.txt`: the post
- `report-<date>.json`: the numbers behind both

How two of the numbers are worked out:

- **Average swap cost**: the week's average gas price x 180,000 gas x ETH/USD. It uses the current ETH price (at run time) for the whole week, not the price at each reading. Without an ETH price, the line is left out.
- **Biggest spike**: the multiple is the peak; the minutes are how long gas stayed more than 5% above the floor, not how long it sat at the peak.

Offline, from a saved `/gas/history` response (no ETH price, so no swap cost line):

```bash
npm run report -- --input week.json
```

This folder has its own dependencies and is not part of the deployed API.
