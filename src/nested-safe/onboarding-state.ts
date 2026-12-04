import type { PortfolioDetailed, SmartWalletResponse } from "@zyfai/sdk";

/** Mirrors @zyfai/sdk NestedSafeOnboardingStep until the published SDK includes #122. */
export type NestedOnboardingStep =
  | "deploy"
  | "register"
  | "deposit"
  | "withdraw"
  | "ready";

export type NestedOnboardingStatus = {
  isNestedOwner: boolean;
  childRegistered: boolean;
  childDeployed: boolean;
  sessionActive: boolean;
  hasPortfolioBalance: boolean;
  suggestedStep: NestedOnboardingStep;
  child: SmartWalletResponse | null;
};

function positiveAmount(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed === "0" || trimmed === "0x" || trimmed === "0x0") {
    return false;
  }
  try {
    if (trimmed.startsWith("0x") || trimmed.startsWith("0X")) {
      return BigInt(trimmed) > 0n;
    }
    if (/^\d+$/.test(trimmed)) return BigInt(trimmed) > 0n;
    const numeric = Number(trimmed);
    return Number.isFinite(numeric) && numeric > 0;
  } catch {
    return false;
  }
}

export function portfolioHasWithdrawableBalance(
  portfolio: PortfolioDetailed | undefined,
): boolean {
  if (!portfolio) return false;
  if (portfolio.hasBalance) return true;
  const buckets = [
    ...Object.values(portfolio.portfolioByAssetType ?? {}),
    ...Object.values(portfolio.portfolioByChain ?? {}).flatMap((byAsset) =>
      Object.values(byAsset),
    ),
  ];
  if (
    buckets.some(
      (entry) =>
        positiveAmount(entry.balance) || positiveAmount(entry.balanceWithFee),
    )
  ) {
    return true;
  }
  if (
    (portfolio.positions ?? []).some(
      (slot) =>
        positiveAmount(slot.underlyingAmountWithFee) ||
        positiveAmount(slot.underlyingAmount) ||
        positiveAmount(slot.amount),
    )
  ) {
    return true;
  }
  return (portfolio.staleBalances ?? []).some((stale) =>
    positiveAmount(stale.balance),
  );
}

function deriveSuggestedStep(flags: {
  isNestedOwner: boolean;
  childRegistered: boolean;
  childDeployed: boolean;
  sessionActive: boolean;
  hasPortfolioBalance: boolean;
}): NestedOnboardingStep {
  if (!flags.isNestedOwner) return "deploy";
  if (!flags.childRegistered || !flags.childDeployed) return "deploy";
  if (!flags.sessionActive) return "register";
  if (!flags.hasPortfolioBalance) return "deposit";
  return "withdraw";
}

export function buildOnboardingStatus(
  flags: Omit<NestedOnboardingStatus, "suggestedStep" | "child">,
  child: SmartWalletResponse | null,
): NestedOnboardingStatus {
  return {
    ...flags,
    child,
    suggestedStep: deriveSuggestedStep(flags),
  };
}