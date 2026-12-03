# Zyfai SDK + Reown Demo

This Vite application shows how to pair the Zyfai TypeScript SDK with [Reown AppKit](https://reown.com/) so you can connect an EOA wallet, fetch protocols, inspect positions, deploy a Safe, and create session keys directly from the browser.

The demo depends on the published `@zyfai/sdk` package (currently 1.9.1).

## 1. Environment Variables

Copy `.env.example` and provide your own keys:

```bash
cp .env.example .env
```

| Variable                        | Description                                |
| ------------------------------- | ------------------------------------------ |
| `VITE_WALLETCONNECT_PROJECT_ID` | WalletConnect / Reown project ID           |
| `VITE_ZYFAI_API_KEY`            | Zyfai API key                              |
| `VITE_DEFAULT_CHAIN_ID`         | Optional chain to pre-select (8453 = Base) |
| `VITE_ZYFAI_EXECUTION_API_URL`  | Execution API origin. `http://localhost:3000` for the local stack. Omit for production. |
| `VITE_ZYFAI_DATA_API_URL`       | Data API origin. `http://localhost:3001` for the local stack. Omit for production. |

## 2. Install & Run

### Full local stack (recommended)

From **zyfai-workspace** root (links local `@zyfai/sdk`, starts API, pool, defi-api, SDK watch, demo on :4004):

```bash
pnpm dev:sdk-demo        # one command
pnpm dev:sdk-demo:clean  # same, clears Vite pre-bundle cache first
```

One-time or after clone: `pnpm dev:sdk-demo:link` (builds SDK + `pnpm link` into this app).

Copy `.env.example` → `.env` with `VITE_ZYFAI_API_KEY` and WalletConnect project id. Nested Safe deploy uses execution API `POST /users/safe-deploy` typed-data; keep `RHINESTONE_API_KEY` in `zyfai-api/.env` only. For a local nested flow you need [zyfai-api#947](https://github.com/ondefy/zyfai-api/pull/947) (or equivalent) on the API checkout, and set `VITE_ZYFAI_EXECUTION_API_URL` and `VITE_ZYFAI_DATA_API_URL`. Omit both to call production.

### Demo only (APIs already running)

```bash
pnpm install --config.minimum-release-age=0
pnpm dev --host localhost --port 4004
```

### Nested Safe walkthrough

Open `/nested-safe` to prototype the monorepo Rhinestone intent path: connect a parent Safe via WalletConnect, deploy the child with EIP-712 intent signatures (not Pimlico `deploySafe`), register via the execution API, then `sendDeposit` from the parent.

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
