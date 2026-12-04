import { useEffect, useState, type ReactNode } from "react";
import { useAppKit } from "@reown/appkit/react";
import {
  getChainConfig,
  getDefaultTokenAddress,
  type Address,
  type DepositResponse,
  type SmartWalletResponse,
  type SupportedChainId,
  type WithdrawResponse,
} from "@zyfai/sdk";
import { decodeEventLog, formatUnits, getAddress, parseAbiItem, type Hex } from "viem";
import { ChainSelector } from "../components/ChainSelector";
import { Header } from "../components/Header";
import { StatusBar } from "../components/StatusBar";
import { Badge, Btn, Callout, Panel, Select } from "../components/ui";
import { SdkProvider, useSdk } from "../context/SdkContext";
import { formatChainName, truncate } from "../utils/formatters";

type DepositAsset = "USDC" | "WETH" | "EURC";

const ASSET_OPTIONS: { value: DepositAsset; label: string }[] = [
  { value: "USDC", label: "USDC (6 decimals)" },
  { value: "WETH", label: "WETH (18 decimals)" },
  { value: "EURC", label: "EURC (6 decimals)" },
];

const TRANSFER_EVENT = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");

type WithdrawalReference = {
  id: string;
  parent: Address;
  child: Address;
  chainId: SupportedChainId;
  asset: DepositAsset;
};

type StepId = "connect" | "deploy" | "register" | "deposit" | "withdraw";

function stepState(
  id: StepId,
  connected: boolean,
  deployed: boolean,
  registered: boolean,
  deposited: boolean,
): "done" | "current" | "waiting" {
  if (id === "connect") return connected ? "done" : "current";
  if (id === "deploy") {
    if (!connected) return "waiting";
    return deployed ? "done" : "current";
  }
  if (id === "register") {
    if (!deployed) return "waiting";
    return registered ? "done" : "current";
  }
  if (id === "deposit") {
    if (!registered) return "waiting";
    return deposited ? "done" : "current";
  }
  if (!registered) return "waiting";
  return "current";
}

export function NestedSafePage() {
  return (
    <SdkProvider>
      <div className="flex flex-col gap-6">
        <Header />
        <StatusBar />
        <ChainSelector />
        <p className="text-sm text-slate-400">
          <a className="text-primary-light underline" href="/">
            All panels
          </a>
        </p>
        <NestedSafeWalkthrough />
      </div>
    </SdkProvider>
  );
}

function NestedSafeWalkthrough() {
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

  const [child, setChild] = useState<SmartWalletResponse | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [deployed, setDeployed] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [amount, setAmount] = useState("");
  const [asset, setAsset] = useState<DepositAsset>("USDC");
  const [deposit, setDeposit] = useState<DepositResponse | null>(null);

  const [withdraw, setWithdraw] = useState<WithdrawResponse | null>(null);
  const [pendingWithdrawal, setPendingWithdrawal] = useState<WithdrawalReference | null>(null);
  const [settledAmount, setSettledAmount] = useState<string | null>(null);

  const readyToDeposit = deployed && registered;
  const deposited = Boolean(deposit?.success);
  const registerDisabled = !deployed || isBusy || registered;

  useEffect(() => {
    setDeployed(false);
    setRegistered(false);
    setDeposit(null);
    setWithdraw(null);
    setPendingWithdrawal(null);
    setSettledAmount(null);
    setChild(null);
    setLookupError(null);
    if (!sdk || !address) return;
    let active = true;
    (async () => {
      try {
        const wallet = await sdk.getSmartWalletAddress(address, selectedChain);
        if (!active) return;
        setChild(wallet);
        if (wallet.isDeployed) {
          setDeployed(true);
        }
        const details = await sdk.getUserDetails("USDC");
        if (!active) return;
        if (details.hasActiveSessionKey && wallet.isDeployed) {
          setRegistered(true);
        }
      } catch (error) {
        if (!active) return;
        const message = (error as Error).message;
        if (message === "NESTED_CHILD_UNREGISTERED") {
          setLookupError(null);
          return;
        }
        setLookupError(message);
      }
    })();
    return () => {
      active = false;
    };
  }, [sdk, address, selectedChain]);

  const connectParent = () => {
    setStatus(
      "WalletConnect is open. In Safe{Wallet}, open the parent Safe before you approve the connection.",
    );
    void open({ view: "ConnectingWalletConnectBasic" });
  };

  const deployChild = async () => {
    if (!ensureSdk() || !address) {
      setStatus("Connect the parent Safe first.");
      return;
    }
    try {
      setIsBusy(true);
      setDeposit(null);
      setWithdraw(null);
      setRegistered(false);
      setStatus(
        `Signing a Rhinestone intent to deploy the child on ${formatChainName(selectedChain)}. Confirm typed data in Safe{Wallet}.`,
      );
      const result = await sdk!.deploySafe(address, selectedChain);
      setLookupError(null);
      const childAddr = result.safeAddress as Address;
      const walletInfo = {
        address: childAddr,
        isDeployed: true,
        isOwner: true,
      };
      setChild(walletInfo);
      setWalletInfo(walletInfo);
      setDeployed(true);
      setStatus(
        `Child deployed at ${truncate(result.safeAddress, 8)}. Register the session key next.`,
      );
    } catch (error) {
      setDeployed(false);
      setStatus(`Child deployment failed: ${(error as Error).message}`);
    } finally {
      setIsBusy(false);
    }
  };

  const registerChild = async () => {
    if (!ensureSdk() || !address || !deployed) return;
    try {
      setIsBusy(true);
      setStatus(
        "Confirm the Safe signature to sign in, then the session-key prompt. The button stays disabled until that finishes.",
      );
      await sdk!.createSessionKey(address, selectedChain);
      const wallet = await sdk!.getSmartWalletAddress(address, selectedChain);
      setChild(wallet);
      setWalletInfo(wallet);
      const details = await sdk!.getUserDetails("USDC");
      if (!details.hasActiveSessionKey) {
        throw new Error("Session key registration did not report as active.");
      }
      setRegistered(true);
      setStatus(
        `Child ${truncate(wallet.address, 8)} is registered. Session active. You can deposit.`,
      );
    } catch (error) {
      setRegistered(false);
      setStatus(`Registration failed: ${(error as Error).message}`);
    } finally {
      setIsBusy(false);
    }
  };

  const depositFromParent = async () => {
    if (!ensureSdk() || !address || !readyToDeposit) return;
    if (!amount || amount === "0") {
      setStatus("Enter a deposit amount in least units.");
      return;
    }
    try {
      setIsBusy(true);
      setStatus(
        `Proposing ${asset} transfer from ${truncate(address, 8)} on ${formatChainName(selectedChain)}. Confirm it in Safe{Wallet}.`,
      );
      const result = await sdk!.sendDeposit(address, selectedChain, amount, asset);
      setDeposit(result);
      if (result.smartWallet) {
        setWalletInfo({
          address: result.smartWallet as Address,
          isDeployed: true,
          isOwner: true,
        });
      }
      setStatus(
        result.success
          ? `Deposit registered. Child ${truncate(result.smartWallet, 8)} · tx ${truncate(result.txHash, 8)}`
          : "Deposit reported a failure.",
      );
    } catch (error) {
      setStatus(`Deposit failed: ${(error as Error).message}`);
    } finally {
      setIsBusy(false);
    }
  };

  const verifyWithdrawal = async (reference: WithdrawalReference) => {
    const { id, parent, child: source, chainId, asset: symbol } = reference;
    setStatus("Withdrawal accepted. Waiting for liquidity settlement and return to parent Safe.");
    const settled = await sdk!.waitForWithdrawComplete(id, chainId);
    if (settled.status !== "completed") {
      throw new Error(`Withdrawal not complete: ${settled.status}`);
    }
    const hashes = [...new Set([settled.syncTxHash, ...settled.asyncLegs.map((leg) => leg.claimTxHash)]
      .filter((hash): hash is string => !!hash))];
    if (!hashes.length) throw new Error("No settlement transaction hashes available to verify the parent payout.");
    const { publicClient } = getChainConfig(chainId);
    const token = getAddress(getDefaultTokenAddress(chainId, symbol));
    let returned = 0n;
    for (const hash of hashes) {
      const receipt = await publicClient.waitForTransactionReceipt({ hash: hash as Hex });
      if (receipt.status !== "success") throw new Error(`Settlement transaction reverted: ${hash}`);
      for (const log of receipt.logs) {
        if (getAddress(log.address) !== token) continue;
        try {
          const decoded = decodeEventLog({ abi: [TRANSFER_EVENT], data: log.data, topics: log.topics });
          if (getAddress(decoded.args.from) === getAddress(source) &&
              getAddress(decoded.args.to) === getAddress(parent)) {
            returned += decoded.args.value;
          }
        } catch { /* unrelated event */ }
      }
    }
    if (returned <= 0n) throw new Error("No child-to-parent token transfer verified in settlement receipts.");
    const formatted = formatUnits(returned, symbol === "WETH" ? 18 : 6);
    setSettledAmount(`${formatted} ${symbol}`);
    setPendingWithdrawal(null);
    setStatus(`Withdrawal completed: ${formatted} ${symbol} verified back in parent Safe ${truncate(parent, 8)}.`);
  };

  const resumeWithdrawal = async () => {
    if (!pendingWithdrawal || !ensureSdk() || !address ||
        getAddress(address) !== getAddress(pendingWithdrawal.parent) ||
        selectedChain !== pendingWithdrawal.chainId) return;
    try {
      setIsBusy(true);
      await verifyWithdrawal(pendingWithdrawal);
    } catch (error) {
      setStatus(`Withdrawal submitted; settlement not yet verified: ${(error as Error).message}`);
    } finally {
      setIsBusy(false);
    }
  };

  const withdrawFromSession = async () => {
    if (!ensureSdk() || !address || !child?.address || !readyToDeposit || pendingWithdrawal || (withdraw?.success && !withdraw.lifecycle)) return;
    if (!amount || amount === "0") {
      setStatus("Enter a withdraw amount in least units.");
      return;
    }
    try {
      setIsBusy(true);
      setSettledAmount(null);
      setStatus(
        `Withdrawing ${amount} ${asset} (least units) via the session key on ${formatChainName(selectedChain)} to the parent Safe.`,
      );
      const result = await sdk!.withdrawFunds(
        address,
        selectedChain,
        amount,
        asset,
      );
      setWithdraw(result);
      if (!result.success) throw new Error(result.message);
      if (!result.lifecycle?.id) {
        setStatus("Withdrawal accepted, but no lifecycle ID was returned. Verify in the treasury before retrying.");
        return;
      }
      const reference: WithdrawalReference = {
        id: result.lifecycle.id,
        parent: address,
        child: child.address,
        chainId: selectedChain,
        asset,
      };
      setPendingWithdrawal(reference);
      try {
        await verifyWithdrawal(reference);
      } catch (error) {
        setStatus(`Withdrawal submitted; settlement not yet verified: ${(error as Error).message}`);
      }
    } catch (error) {
      setStatus(`Withdrawal failed: ${(error as Error).message}`);
    } finally {
      setIsBusy(false);
    }
  };

  const connectState = stepState(
    "connect",
    isConnected,
    deployed,
    registered,
    deposited,
  );
  const deployState = stepState(
    "deploy",
    isConnected,
    deployed,
    registered,
    deposited,
  );
  const registerState = stepState(
    "register",
    isConnected,
    deployed,
    registered,
    deposited,
  );
  const depositState = stepState(
    "deposit",
    isConnected,
    deployed,
    registered,
    deposited,
  );
  const withdrawState = stepState(
    "withdraw",
    isConnected,
    deployed,
    registered,
    deposited,
  );

  const displayChild = child?.address;

  return (
    <Panel
      title="Nested Safe"
      description="Connect the parent Safe, deploy its Rhinestone intent child (typed-data signatures), register the session key, deposit, then withdraw."
    >
      <ol className="flex flex-col gap-4">
        <Step n={1} title="Connect the parent Safe" state={connectState}>
          <p>
            In Safe{"{Wallet}"}, open the parent Safe before you approve
            WalletConnect. This route signs Rhinestone intents with typed data,
            not raw user-operation hashes.
          </p>
          <Btn disabled={isConnected || isBusy} onClick={connectParent}>
            Connect parent Safe
          </Btn>
        </Step>

        <Step n={2} title="Deploy child (Rhinestone intent)" state={deployState}>
          <p>
            Calls <code className="text-xs">deploySafe</code>: the execution API
            prepares a Rhinestone intent and returns EIP-712 typed data. Confirm
            the prompt in Safe{"{Wallet}"}.
          </p>
          {displayChild ? (
            <p className="text-sm text-slate-400">
              Predicted / registered child:{" "}
              <code className="text-xs">{displayChild}</code>
            </p>
          ) : null}
          {lookupError ? <Callout>{lookupError}</Callout> : null}
          {isConnected && !child && !lookupError ? (
            <p className="text-sm text-slate-400">
              No child registered yet. Deploy will return the counterfactual
              address from the execution API.
            </p>
          ) : null}
          <Btn
            disabled={!isConnected || isBusy || deployed}
            onClick={() => void deployChild()}
          >
            Deploy child Safe
          </Btn>
        </Step>

        <Step n={3} title="Register session key" state={registerState}>
          <p>
            Calls <code className="text-xs">createSessionKey</code>: enable
            calldata via intent, then{" "}
            <code className="text-xs">POST /session-keys/add</code> with{" "}
            <code className="text-xs">chainId</code> only.
          </p>
          <Btn
            disabled={registerDisabled}
            onClick={() => void registerChild()}
          >
            Register session
          </Btn>
        </Step>

        <Step n={4} title="Deposit from parent" state={depositState}>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm">
              Amount (least units)
              <input
                className="rounded border border-slate-600 bg-slate-900 px-2 py-1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="100000"
              />
            </label>
            <label className="flex min-w-48 flex-col gap-1 text-sm">
              Asset
              <Select
                value={asset}
                onChange={(e) => setAsset(e.target.value as DepositAsset)}
              >
                {ASSET_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </label>
          </div>
          <Btn
            disabled={!readyToDeposit || isBusy}
            onClick={() => void depositFromParent()}
          >
            sendDeposit from parent
          </Btn>
          {deposit ? (
            <Callout>
              Deposit id {deposit.registration?.id ?? "—"} ·{" "}
              {deposit.success ? "success" : "failed"}
            </Callout>
          ) : null}
        </Step>

        <Step n={5} title="Withdraw via session key" state={withdrawState}>
          <p>
            Calls <code className="text-xs">withdrawFunds</code> for the same
            amount and asset. The session key submits this. The parent Safe
            does not sign it. Net funds return from the child to the parent Safe.
            Existing positions can be withdrawn without a new deposit.
          </p>
          <Btn
            disabled={!readyToDeposit || !child?.address || isBusy || !!pendingWithdrawal || !!(withdraw?.success && !withdraw.lifecycle)}
            onClick={() => void withdrawFromSession()}
          >
            withdrawFunds
          </Btn>
          {pendingWithdrawal ? (
            <div className="flex flex-col gap-2">
              <p>Withdrawal {pendingWithdrawal.id} · awaiting verified settlement</p>
              <Btn disabled={isBusy} onClick={() => void resumeWithdrawal()}>Check settlement (no new withdrawal)</Btn>
            </div>
          ) : null}
          {settledAmount ? <Callout>Verified payout to {address}: {settledAmount}</Callout> : null}
          {withdraw ? (
            <Callout>
              {withdraw.type} · {withdraw.amount} · {withdraw.message}
              {withdraw.txHash ? ` · tx ${truncate(withdraw.txHash, 8)}` : ""}
            </Callout>
          ) : null}
        </Step>
      </ol>
    </Panel>
  );
}

function Step({
  n,
  title,
  state,
  children,
}: {
  n: number;
  title: string;
  state: "done" | "current" | "waiting";
  children: ReactNode;
}) {
  const badgeColor: "green" | "purple" | "slate" =
    state === "done" ? "green" : state === "current" ? "purple" : "slate";
  return (
    <li
      className={`rounded-lg border p-4 ${
        state === "current"
          ? "border-primary-light/50 bg-slate-900/80"
          : "border-slate-700 bg-slate-900/40"
      }`}
    >
      <div className="mb-2 flex items-center gap-2">
        <span className="text-sm font-medium text-slate-500">{n}.</span>
        <span className="font-medium">{title}</span>
        <Badge color={badgeColor}>{state}</Badge>
      </div>
      <div className="flex flex-col gap-3 text-sm text-slate-300">{children}</div>
    </li>
  );
}