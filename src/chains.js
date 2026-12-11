import { defineChain } from "viem";

/**
 * The four chains the server reads from, defined locally instead of importing
 * "viem/chains". That entry point loads every chain viem knows about (several
 * hundred definitions, ~23 MB of RSS) just to hand us four objects.
 *
 * Only the fields our read-only calls (getBlock, getFeeHistory, getGasPrice,
 * readContract) need are kept. viem's OP-stack formatters for Base and OP
 * Mainnet only matter for full transaction objects, which we never request.
 * Default RPC URLs match viem's own definitions.
 */
const ether = { name: "Ether", symbol: "ETH", decimals: 18 };

export const base = defineChain({
  id: 8453,
  name: "Base",
  nativeCurrency: ether,
  rpcUrls: { default: { http: ["https://mainnet.base.org"] } },
});

export const mainnet = defineChain({
  id: 1,
  name: "Ethereum",
  nativeCurrency: ether,
  rpcUrls: { default: { http: ["https://ethereum.reth.rs/rpc"] } },
});

export const optimism = defineChain({
  id: 10,
  name: "OP Mainnet",
  nativeCurrency: ether,
  rpcUrls: { default: { http: ["https://mainnet.optimism.io"] } },
});

export const arbitrum = defineChain({
  id: 42161,
  name: "Arbitrum One",
  nativeCurrency: ether,
  rpcUrls: { default: { http: ["https://arb1.arbitrum.io/rpc"] } },
});
