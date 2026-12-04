import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useAppKit } from "@reown/appkit/react";
import {
  getChainConfig,
  getDefaultTokenAddress,
  type Address,
  type DepositResponse,
  type SupportedChainId,
  type WithdrawResponse,
} from "@zyfai/sdk";
import { decodeEventLog, formatUnits, getAddress, parseAbiItem, type Hex } from "viem";
import { ChainSelector } from "../components/ChainSelector";
import { Header } from "../components/Header";
import { SdkStepRefWidget } from "../components/SdkStepRefWidget";
import { StatusBar } from "../components/StatusBar";
import { Badge, Btn, Callout, Panel, Select } from "../components/ui";
import { SdkProvider, useSdk } from "../context/SdkContext";
import {
  NESTED_SAFE_FLOW_SUMMARY,
  NESTED_SAFE_STEP_REFS,
  type NestedWalkthroughStepId,
} from "../nested-safe/sdk-step-refs";
import type { NestedOnboardingStep } from "../nested-safe/onboarding-state";
import { useNestedSafeOnboarding } from "../nested-safe/useNestedSafeOnboarding";
import { formatChainName, truncate } from "../utils/formatters";

type DepositAsset = "USDC" | "WETH" | "EURC";

const ASSET_OPTIONS: { value: DepositAsset; label: string }[] = [
  { value: "USDC", label: "USDC (6 decimals)" },
  { value: "WETH", label: "WETH (18 decimals)" },
  { value: "EURC", label: "EURC (6 decimals)" },
];

const TRANSFER_EVENT = parseAbiItem(
  "event Transfer(address indexed from, address indexed to, uint256 value)",
);

type WithdrawalReference = {
  id: string;
  parent: Address;
  child: Address;
  chainId: SupportedChainId;
  asset: DepositAsset;
};

const STEP_ORDER: NestedWalkthroughStepId[] = [
  "connect",
  "deploy",
  "register",
  "deposit",
  "withdraw",
];

function sdkStepToWalkthrough(
  step: NestedOnboardingStep | null,
): NestedWalkthroughStepId {
  if (!step || step === "ready") return "withdraw";
  return step;
}

function stepProgress(
  id: NestedWalkthroughStepId,
  connected: boolean,
  deployed: boolean,
  registered: boolean,
  funded: boolean,
  depositSessionDone: boolean,
): "done" | "next" | "open" {
  if (id === "connect") return connected ? "done" : "next";
  if (id === "deploy") {
    if (!connected) return "open";
    return deployed ? "done" : "next";
  }
  if (id === "register") {
    if (!deployed) return "open";
    return registered ? "done" : "next";
  }
  if (id === "deposit") {
    if (!registered) return "open";
    return funded || depositSessionDone ? "done" : "next";
  }
  if (funded) return "done";
  if (!registered) return "open";
  return "next";
}

function suggestedWalkthroughStep(
  connected: boolean,
  deployed: boolean,
  registered: boolean,
  funded: boolean,
  depositSessionDone: boolean,
  sdkSuggested: NestedOnboardingStep | null,
): NestedWalkthroughStepId {
  if (!connected) return "connect";
  if (sdkSuggested) return sdkStepToWalkthrough(sdkSuggested);
  for (const id of STEP_ORDER) {
    const p = stepProgress(
      id,
      connected,
      deployed,
      registered,
      funded,
      depositSessionDone,
    );
    if (p !== "done") return id;
  }
  return "withdraw";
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
    selectedChain,
    setStatus,
    setIsBusy,
    ensureSdk,
    setWalletInfo,
    isSdkLinked,
  } = useSdk();

  const {
    hydration,
    hydrationError,
    onboarding,
    child,
    refresh,
    deployed,
    registered,
    hasWithdrawableBalance,
    suggestedStep: sdkSuggested,
  } = useNestedSafeOnboarding(sdk, address, selectedChain, isSdkLinked);

  const [amount, setAmount] = useState("");
  const [asset, setAsset] = useState<DepositAsset>("USDC");
  const [deposit, setDeposit] = useState<DepositResponse | null>(null);
  const [withdraw, setWithdraw] = useState<WithdrawResponse | null>(null);
  const [pendingWithdrawal, setPendingWithdrawal] =
    useState<WithdrawalReference | null>(null);
  const [settledAmount, setSettledAmount] = useState<string | null>(null);
  const [runningStep, setRunningStep] =
    useState<NestedWalkthroughStepId | null>(null);

  const depositSessionDone = Boolean(deposit?.success);
  const funded = hasWithdrawableBalance;
  const readyToWithdraw = deployed && registered;

  const recommended = useMemo(
    () =>
      suggestedWalkthroughStep(
        isConnected,
        deployed,
        registered,
        funded,
        depositSessionDone,
        sdkSuggested,
      ),
    [
      isConnected,
      deployed,
      registered,
      funded,
      depositSessionDone,
      sdkSuggested,
    ],
  );

  const [focusedStep, setFocusedStep] =
    useState<NestedWalkthroughStepId>("connect");

  useEffect(() => {
    if (hydration !== "ready") return;
    setFocusedStep(recommended);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChain, address, hydration]);

  useEffect(() => {
    if (child?.address) {
      setWalletInfo(child);
    }
  }, [child, setWalletInfo]);

  useEffect(() => {
    setPendingWithdrawal(null);
    setSettledAmount(null);
    setWithdraw(null);
  }, [address, selectedChain]);

  const busy = runningStep !== null;

  const runAction = async (
    step: NestedWalkthroughStepId,
    fn: () => Promise<void>,
  ) => {
    setRunningStep(step);
    setIsBusy(true);
    try {
      await fn();
    } finally {
      setRunningStep(null);
      setIsBusy(false);
    }
  };

  const runFocused = (id: NestedWalkthroughStepId) => {
    if (focusedStep !== id) setFocusedStep(id);
  };

  const connectParent = () => {
    runFocused("connect");
    setStatus(
      "WalletConnect is open. In Safe{Wallet}, open the parent Safe before you approve the connection.",
    );
    void open({ view: "ConnectingWalletConnectBasic" });
  };

  const deployChild = async () => {
    runFocused("deploy");
    if (!ensureSdk() || !address) {
      setStatus("Connect the parent Safe first.");
      return;
    }
    const wasDeployed = deployed;
    await runAction("deploy", async () => {
      if (wasDeployed) {
        setStatus("Child already deployed on this chain. Verifying with the API…");
      } else {
        setDeposit(null);
        setWithdraw(null);
        setStatus(
          `Signing a Rhinestone intent to deploy the child on ${formatChainName(selectedChain)}. Confirm typed data in Safe{Wallet}.`,
        );
      }
      const result = await sdk!.deploySafe(address, selectedChain);
      setWalletInfo({
        address: result.safeAddress as Address,
        isDeployed: true,
        isOwner: true,
      });
      await refresh();
      setStatus(
        wasDeployed
          ? `Child verified at ${truncate(result.safeAddress, 8)}.`
          : `Child deployed at ${truncate(result.safeAddress, 8)}.`,
      );
    }).catch((error) => {
      setStatus(`Child deployment failed: ${(error as Error).message}`);
    });
  };

  const registerChild = async () => {
    runFocused("register");
    if (!ensureSdk() || !address) {
      setStatus("Connect the parent Safe first.");
      return;
    }
    await runAction("register", async () => {
      if (registered) {
        setStatus("Session already active. Re-running createSessionKey…");
      } else {
        setStatus("Signing in and registering the session key on the child.");
      }
      const session = await sdk!.createSessionKey(address, selectedChain);
      await refresh();
      if (session.alreadyActive) {
        setStatus("Session key was already active.");
        return;
      }
      await refresh();
      const details = await sdk!.getUserDetails("USDC");
      if (!details.hasActiveSessionKey) {
        throw new Error("Session key registration did not report as active.");
      }
      const wallet = await sdk!.getSmartWalletAddress(address, selectedChain);
      setStatus(
        `Child ${truncate(wallet.address, 8)} registered. Session active.`,
      );
    }).catch((error) => {
      setStatus(`Registration failed: ${(error as Error).message}`);
    });
  };

  const depositFromParent = async () => {
    runFocused("deposit");
    if (!ensureSdk() || !address) {
      setStatus("Connect the parent Safe first.");
      return;
    }
    if (!amount || amount === "0") {
      setStatus("Enter a deposit amount in least units.");
      return;
    }
    await runAction("deposit", async () => {
      if (!registered) {
        setStatus(
          "Session not active yet. Attempting sendDeposit anyway.",
        );
      }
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
      await refresh();
      setStatus(
        result.success
          ? `Deposit registered. Child ${truncate(result.smartWallet, 8)} · tx ${truncate(result.txHash, 8)}`
          : "Deposit reported a failure.",
      );
    }).catch((error) => {
      setStatus(`Deposit failed: ${(error as Error).message}`);
    });
  };

  const verifyWithdrawal = async (reference: WithdrawalReference) => {
    const { id, parent, child: source, chainId, asset: symbol } = reference;
    setStatus(
      "Withdrawal accepted. Waiting for liquidity settlement and return to parent Safe.",
    );
    const settled = await sdk!.waitForWithdrawComplete(id, chainId);
    if (settled.status !== "completed") {
      throw new Error(`Withdrawal not complete: ${settled.status}`);
    }
    const hashes = [
      ...new Set(
        [settled.syncTxHash, ...settled.asyncLegs.map((leg) => leg.claimTxHash)]
          .filter((hash): hash is string => Boolean(hash)),
      ),
    ];
    if (!hashes.length) {
      throw new Error(
        "No settlement transaction hashes available to verify the parent payout.",
      );
    }
    const { publicClient } = getChainConfig(chainId);
    const token = getAddress(getDefaultTokenAddress(chainId, symbol));
    let returned = 0n;
    for (const hash of hashes) {
      const receipt = await publicClient.waitForTransactionReceipt({
        hash: hash as Hex,
      });
      if (receipt.status !== "success") {
        throw new Error(`Settlement transaction reverted: ${hash}`);
      }
      for (const log of receipt.logs) {
        if (getAddress(log.address) !== token) continue;
        try {
          const decoded = decodeEventLog({
            abi: [TRANSFER_EVENT],
            data: log.data,
            topics: log.topics,
          });
          if (
            getAddress(decoded.args.from) === getAddress(source) &&
            getAddress(decoded.args.to) === getAddress(parent)
          ) {
            returned += decoded.args.value;
          }
        } catch {
          /* unrelated event */
        }
      }
    }
    if (returned <= 0n) {
      throw new Error(
        "No child-to-parent token transfer verified in settlement receipts.",
      );
    }
    const formatted = formatUnits(returned, symbol === "WETH" ? 18 : 6);
    setSettledAmount(`${formatted} ${symbol}`);
    setPendingWithdrawal(null);
    setStatus(
      `Withdrawal completed: ${formatted} ${symbol} verified back in parent Safe ${truncate(parent, 8)}.`,
    );
    await refresh();
  };

  const resumeWithdrawal = async () => {
    if (
      !pendingWithdrawal ||
      !ensureSdk() ||
      !address ||
      getAddress(address) !== getAddress(pendingWithdrawal.parent) ||
      selectedChain !== pendingWithdrawal.chainId
    ) {
      return;
    }
    await runAction("withdraw", async () => {
      await verifyWithdrawal(pendingWithdrawal);
    }).catch((error) => {
      setStatus(
        `Withdrawal submitted; settlement not yet verified: ${(error as Error).message}`,
      );
    });
  };

  const withdrawFromSession = async () => {
    runFocused("withdraw");
    if (!ensureSdk() || !address) {
      setStatus("Connect the parent Safe first.");
      return;
    }
    if (!child?.address || !readyToWithdraw) {
      setStatus("Deploy the child and register the session before withdrawing.");
      return;
    }
    if (pendingWithdrawal || (withdraw?.success && !withdraw.lifecycle)) {
      setStatus("A withdrawal is already in progress. Use check settlement.");
      return;
    }
    if (!amount || amount === "0") {
      setStatus("Enter a withdraw amount in least units.");
      return;
    }
    await runAction("withdraw", async () => {
      if (!funded) {
        setStatus(
          "No portfolio balance detected yet. Attempting withdrawFunds anyway.",
        );
      }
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
      if (!result.success) {
        throw new Error(result.message);
      }
      if (!result.lifecycle?.id) {
        setStatus(
          "Withdrawal accepted, but no lifecycle ID was returned. Verify in the treasury before retrying.",
        );
        return;
      }
      const reference: WithdrawalReference = {
        id: result.lifecycle.id,
        parent: address,
        child: child.address as Address,
        chainId: selectedChain,
        asset,
      };
      setPendingWithdrawal(reference);
      try {
        await verifyWithdrawal(reference);
      } catch (error) {
        setStatus(
          `Withdrawal submitted; settlement not yet verified: ${(error as Error).message}`,
        );
      }
    }).catch((error) => {
      setStatus(`Withdrawal failed: ${(error as Error).message}`);
    });
  };

  const displayChild = child?.address;

  const stepUi = (id: NestedWalkthroughStepId) => {
    const progress = stepProgress(
      id,
      isConnected,
      deployed,
      registered,
      funded,
      depositSessionDone,
    );
    return { progress, isFocused: focusedStep === id };
  };

  const actionEnabled = (id: NestedWalkthroughStepId) =>
    focusedStep === id && !busy;

  const isLoading = (id: NestedWalkthroughStepId) => runningStep === id;

  return (
    <Panel title="Nested Safe" description={NESTED_SAFE_FLOW_SUMMARY}>
      <p className="mb-4 text-sm text-slate-400">
        Click a step to focus it and run actions out of order. Suggested next:{" "}
        <button
          type="button"
          className="text-primary-light underline"
          onClick={() => setFocusedStep(recommended)}
        >
          {NESTED_SAFE_STEP_REFS[recommended].title}
        </button>
        . Status via{" "}
        <code className="text-xs">getNestedSafeOnboardingStatus</code>.
      </p>

      {hydration === "awaiting-link" ? (
        <Callout>
          Wallet is connected in Reown, but Zyfai login (SIWE) is not finished
          yet. Approve the sign-in request in the connected wallet (parent Safe
          in Safe{"{Wallet}"}, not an owner EOA in the browser). Check the
          status bar for link progress or errors.
        </Callout>
      ) : null}

      {hydration === "loading" ? (
        <Callout>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block size-3 animate-spin rounded-full border-2 border-primary-light border-r-transparent" />
            Reading child deploy, session, and portfolio from the SDK…
          </span>
        </Callout>
      ) : null}

      {hydration === "ready" && onboarding ? (
        <AccountStateSummary onboarding={onboarding} parent={address} />
      ) : null}

      {hydrationError ? <Callout>{hydrationError}</Callout> : null}

      <ol className="flex flex-col gap-4">
        <WalkthroughStep
          n={1}
          {...stepUi("connect")}
          stepRef={NESTED_SAFE_STEP_REFS.connect}
          onFocus={() => setFocusedStep("connect")}
        >
          <p>
            In Safe{"{Wallet}"}, open the parent Safe before you approve
            WalletConnect.
          </p>
          <Btn
            disabled={!actionEnabled("connect")}
            onClick={connectParent}
          >
            {isConnected ? "Open WalletConnect again" : "Connect parent Safe"}
          </Btn>
        </WalkthroughStep>

        <WalkthroughStep
          n={2}
          {...stepUi("deploy")}
          stepRef={NESTED_SAFE_STEP_REFS.deploy}
          onFocus={() => setFocusedStep("deploy")}
        >
          {displayChild ? (
            <p className="text-sm text-slate-400">
              Child: <code className="text-xs">{displayChild}</code>
              {deployed ? " · deployed on chain" : " · registered, not deployed"}
            </p>
          ) : null}
          {isConnected && !child && hydration === "ready" ? (
            <p className="text-sm text-slate-400">
              No child in the API yet. Deploy returns the counterfactual address.
            </p>
          ) : null}
          <Btn
            disabled={!actionEnabled("deploy") || !address}
            loading={isLoading("deploy")}
            loadingLabel={deployed ? "Verifying child…" : "Deploying child…"}
            onClick={() => void deployChild()}
          >
            {deployed ? "Verify / redeploy child" : "Deploy child Safe"}
          </Btn>
        </WalkthroughStep>

        <WalkthroughStep
          n={3}
          {...stepUi("register")}
          stepRef={NESTED_SAFE_STEP_REFS.register}
          onFocus={() => setFocusedStep("register")}
        >
          <Btn
            disabled={!actionEnabled("register") || !address}
            loading={isLoading("register")}
            loadingLabel={
              registered ? "Confirming session…" : "Registering session…"
            }
            onClick={() => void registerChild()}
          >
            {registered ? "Session active — re-register" : "Register session"}
          </Btn>
        </WalkthroughStep>

        <WalkthroughStep
          n={4}
          {...stepUi("deposit")}
          stepRef={NESTED_SAFE_STEP_REFS.deposit}
          onFocus={() => setFocusedStep("deposit")}
        >
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm">
              Amount (least units)
              <input
                className="rounded border border-slate-600 bg-slate-900 px-2 py-1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="100000"
                disabled={busy}
              />
            </label>
            <label className="flex min-w-48 flex-col gap-1 text-sm">
              Asset
              <Select
                value={asset}
                onChange={(e) => setAsset(e.target.value as DepositAsset)}
                disabled={busy}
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
            disabled={!actionEnabled("deposit") || !address}
            loading={isLoading("deposit")}
            loadingLabel="Waiting for parent Safe…"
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
        </WalkthroughStep>

        <WalkthroughStep
          n={5}
          {...stepUi("withdraw")}
          stepRef={NESTED_SAFE_STEP_REFS.withdraw}
          onFocus={() => setFocusedStep("withdraw")}
        >
          <p>
            Calls <code className="text-xs">withdrawFunds</code> for the same
            amount and asset. The session key submits this. The parent Safe does
            not sign it. Net funds return from the child to the parent Safe.
            Existing positions can be withdrawn without a new deposit in this
            session.
          </p>
          <Btn
            disabled={
              !actionEnabled("withdraw") ||
              !address ||
              !child?.address ||
              !readyToWithdraw ||
              !!pendingWithdrawal ||
              !!(withdraw?.success && !withdraw.lifecycle)
            }
            loading={isLoading("withdraw")}
            loadingLabel="Submitting via session key…"
            onClick={() => void withdrawFromSession()}
          >
            withdrawFunds
          </Btn>
          {pendingWithdrawal ? (
            <div className="flex flex-col gap-2 text-sm text-slate-400">
              <p>
                Withdrawal {pendingWithdrawal.id} · awaiting verified
                settlement
              </p>
              <Btn
                disabled={busy}
                onClick={() => void resumeWithdrawal()}
              >
                Check settlement (no new withdrawal)
              </Btn>
            </div>
          ) : null}
          {settledAmount ? (
            <Callout>
              Verified payout to {address}: {settledAmount}
            </Callout>
          ) : null}
          {withdraw ? (
            <Callout>
              {withdraw.type} · {withdraw.amount} · {withdraw.message}
              {withdraw.txHash ? ` · tx ${truncate(withdraw.txHash, 8)}` : ""}
            </Callout>
          ) : null}
        </WalkthroughStep>
      </ol>
    </Panel>
  );
}

function AccountStateSummary({
  onboarding,
  parent,
}: {
  onboarding: import("../nested-safe/onboarding-state").NestedOnboardingStatus;
  parent: string | undefined;
}) {
  const rows: { label: string; value: string }[] = [
    { label: "Parent", value: parent ? truncate(parent, 10) : "—" },
    {
      label: "Nested owner",
      value: onboarding.isNestedOwner ? "yes" : "no (connect parent Safe)",
    },
    {
      label: "Child registered",
      value: onboarding.childRegistered ? "yes" : "no",
    },
    {
      label: "Child deployed",
      value: onboarding.childDeployed ? "yes" : "no",
    },
    {
      label: "Session active",
      value: onboarding.sessionActive ? "yes" : "no",
    },
    {
      label: "Portfolio balance",
      value: onboarding.hasPortfolioBalance ? "yes" : "no",
    },
    { label: "SDK suggests", value: onboarding.suggestedStep },
  ];
  return (
    <div className="mb-4 rounded-md border border-slate-600/60 bg-slate-950/50 p-3 text-xs text-slate-300">
      <p className="mb-2 font-medium text-slate-200">Account state</p>
      <dl className="grid gap-1 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label} className="flex gap-2">
            <dt className="text-slate-500">{row.label}</dt>
            <dd className="font-mono text-[11px]">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function WalkthroughStep({
  n,
  progress,
  isFocused,
  stepRef,
  onFocus,
  children,
}: {
  n: number;
  progress: "done" | "next" | "open";
  isFocused: boolean;
  stepRef: (typeof NESTED_SAFE_STEP_REFS)[NestedWalkthroughStepId];
  onFocus: () => void;
  children: ReactNode;
}) {
  const badge: { color: "green" | "purple" | "slate"; label: string } =
    isFocused
      ? { color: "purple", label: "focused" }
      : progress === "done"
        ? { color: "green", label: "done" }
        : progress === "next"
          ? { color: "purple", label: "suggested" }
          : { color: "slate", label: "idle" };

  const cardClass = isFocused
    ? "border-primary-light/70 bg-slate-900/90 ring-1 ring-primary-light/30"
    : progress === "next"
      ? "border-primary-light/30 bg-slate-900/70"
      : "border-slate-700 bg-slate-900/40";

  return (
    <li
      className={`rounded-lg border p-4 transition-colors ${cardClass}`}
      role="group"
      aria-label={stepRef.title}
    >
      <button
        type="button"
        onClick={onFocus}
        className="mb-2 flex w-full flex-wrap items-center gap-2 rounded text-left hover:opacity-90"
      >
        <span className="text-sm font-medium text-slate-500">{n}.</span>
        <span className="font-medium text-white">{stepRef.title}</span>
        <Badge color={badge.color}>{badge.label}</Badge>
        <span className="text-xs text-slate-500">(click to focus)</span>
      </button>
      <SdkStepRefWidget stepRef={stepRef} />
      <div className="mt-3 flex flex-col gap-3 text-sm text-slate-300">
        {children}
      </div>
    </li>
  );
}