# Zyfai SDK + Reown Demo

This Vite application shows how to pair the Zyfai TypeScript SDK with [Reown AppKit](https://reown.com/) so you can connect an EOA wallet, fetch protocols, inspect positions, deploy a Safe, and create session keys directly from the browser.

The demo depends on the published `@zyfai/sdk` package (currently 1.8.3).

## 1. Environment Variables

Copy `env.example` and provide your own keys:

```bash
cp env.example .env
```

| Variable                        | Description                                |
| ------------------------------- | ------------------------------------------ |
| `VITE_WALLETCONNECT_PROJECT_ID` | WalletConnect / Reown project ID           |
| `VITE_ZYFAI_API_KEY`            | Zyfai API key                              |
| `VITE_DEFAULT_CHAIN_ID`         | Optional chain to pre-select (8453 = Base) |
| `VITE_ZYFAI_EXECUTION_API_URL`  | Execution API origin. `http://localhost:3000` for the local stack. Omit for production. |
| `VITE_ZYFAI_DATA_API_URL`       | Data API origin. `http://localhost:3001` for the local stack. Omit for production. |

## 2. Install & Run

```bash
pnpm install
pnpm dev              # start Vite dev server on http://localhost:5173
```

## 3. What the UI Does

- Initializes Reown AppKit with the same network list as the SDK (Base, Arbitrum, Plasma)
- Prompts the user to connect a wallet via AppKit and binds it via `sdk.connectAccount(walletClient)`
- Resolves deterministic Safe addresses (even if they are not deployed yet) via `getSmartWalletAddress`
- Deploys Safes on demand through `deploySafe`
- Creates + registers session keys through `createSessionKey` (sign + `/session-keys/add`)
- **Deposits funds** into the Zyfai smart wallet via `depositFunds` (with preset token buttons for USDC/WETH per chain)
- **Withdraws funds** from the Zyfai smart wallet via `withdrawFunds` (full or partial, with optional receiver)
- Fetches data helpers:
  - `getAvailableProtocols(chainId)`
  - `getPositions(userAddress, chainId)`
  - `getEarnings(userAddress, chainId)`

This flow lets you verify the complete SDK lifecycle - Safe deployment, session key creation, fund management (deposit/withdraw), and data retrieval - for both existing users (with active positions) and brand-new wallets against the Zyfai backend.
