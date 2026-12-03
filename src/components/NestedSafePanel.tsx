import { useState } from "react";
import { useAppKit } from "@reown/appkit/react";
import type { Address, DepositResponse } from "@zyfai/sdk";
import { useSdk } from "../context/SdkContext";
import { Btn, Callout, Panel, Select } from "./ui";
import { formatChainName, truncate } from "../utils/formatters";

/** The nested child cannot confirm a WalletConnect login. */
const KNOWN_CHILD = "0xFdd317D34d974777Ef7E47F4465171C384dc2e93";

type DepositAsset = "USDC" | "WETH" | "EURC";

const ASSET_OPTIONS: { value: DepositAsset; label: string }[] = [
  { value: "USDC", label: "USDC (6 decimals)" },
  { value: "WETH", label: "WETH (18 decimals)" },
  { value: "EURC", label: "EURC (6 decimals)" },
];

function sameAddress(left?: string, right?: string) {
  return !!left && !!right && left.toLowerCase() === right.toLowerCase();
}

export function NestedSafePanel() {
  const { open } = useAppKit();
  const {
    sdk,
    address,
    isConnected,
    isBusy,
    selectedChain,
    setStatus,
    setIsBusy,
    ensureSdk,
    setWalletInfo,
  } = useSdk();

  const [amount, setAmount] = useState("");
  const [asset, setAsset] = useState<DepositAsset>("USDC");
  const [outcome, setOutcome] = useState<DepositResponse | null>(null);

  const connectedIsChild = sameAddress(address, KNOWN_CHILD);

  const connectParentSafe = () => {
    setStatus(
      "WalletConnect is open. In Safe{Wallet}, switch to the parent Safe, then approve the connection.",
    );
    void open({ view: "ConnectingWalletConnectBasic" });
  };

  const depositFromParent = async () => {
    if (!ensureSdk()) return;
    if (!address) {
      setStatus("Connect the parent Safe with WalletConnect first.");
      return;
    }
    if (connectedIsChild) {
      setStatus(
        "This session is the child Safe. Disconnect and connect the parent Safe instead.",
      );
      return;
    }
    if (!amount || amount === "0") {
      setStatus("Enter a deposit amount in least units.");
      return;
    }

    try {
      setIsBusy(true);
      setOutcome(null);
      setStatus(
        `Proposing ${asset} transfer from parent ${truncate(address, 8)} on ${formatChainName(selectedChain)}. Confirm it in Safe{Wallet}.`,
      );
      const res = await sdk!.sendDeposit(
        address,
        selectedChain,
        amount,
        asset,
      );
      setOutcome(res);
      if (res.smartWallet) {
        setWalletInfo({
          address: res.smartWallet as Address,
          isDeployed: true,
          isOwner: true,
        });
      }
      setStatus(
        res.success
          ? `Deposit registered. Child ${truncate(res.smartWallet, 8)} · tx ${truncate(res.txHash, 8)}`
          : "Deposit reported a failure.",
      );
    } catch (error) {
      setStatus(`Nested deposit failed: ${(error as Error).message}`);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Panel
      title="Nested Safe"
      description="Connect the parent Safe itself with WalletConnect. The SDK deploys the child and proposes the deposit from that Safe."
    >
      <Callout>
        In Safe{"{Wallet}"}, open the parent Safe before you scan the code. The
        account that signs is the parent, not an owner EOA and not the child.
        The step-by-step flow, starting from an undeployed child, is on{" "}
        <a className="text-primary-light underline" href="/nested-safe">
          /nested-safe
        </a>
        .
      </Callout>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Btn variant="primary" onClick={connectParentSafe} disabled={isBusy}>
          Connect parent Safe
        </Btn>
        {isConnected && address && (
          <span className="text-xs text-slate-400">
            Connected{" "}
            <code className="font-mono text-slate-200">{address}</code>
            {connectedIsChild && " · this is the child, not the parent"}
          </span>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex max-w-xs flex-col gap-1 text-sm text-slate-400">
          Asset
          <Select
            value={asset}
            onChange={(event) => setAsset(event.target.value as DepositAsset)}
          >
            {ASSET_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm text-slate-400">
          Amount (least units)
          <input
            className="rounded-lg border border-dark-500 bg-dark-800 px-3 py-2 text-sm text-white"
            value={amount}
            placeholder="100000 = 0.1 USDC"
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <Btn
          variant="success"
          onClick={depositFromParent}
          disabled={isBusy || !isConnected || connectedIsChild}
        >
          Deposit from parent
        </Btn>
      </div>

      {outcome?.smartWallet && (
        <p className="mt-3 text-xs text-slate-400">
          Child Safe {outcome.smartWallet}
          {outcome.txHash ? ` · ${outcome.txHash}` : ""}
        </p>
      )}
    </Panel>
  );
}
