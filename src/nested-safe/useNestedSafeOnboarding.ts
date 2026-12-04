import { useCallback, useEffect, useState } from "react";
import type {
  NestedSafeOnboardingStatus as SdkNestedOnboardingStatus,
  SmartWalletResponse,
  SupportedChainId,
  ZyfaiSDK,
} from "@zyfai/sdk";
import {
  buildOnboardingStatus,
  portfolioHasWithdrawableBalance,
  type NestedOnboardingStatus,
  type NestedOnboardingStep,
} from "./onboarding-state";

function fromSdkOnboardingStatus(
  status: SdkNestedOnboardingStatus,
): NestedOnboardingStatus {
  const suggestedStep =
    status.suggestedStep === "register"
      ? "deploy"
      : (status.suggestedStep as NestedOnboardingStep);
  return { ...status, suggestedStep };
}

export type OnboardingHydration =
  | "idle"
  | "awaiting-link"
  | "loading"
  | "ready"
  | "error";

/**
 * Hydrates nested walkthrough state from public SDK methods.
 * After @zyfai/sdk ships getNestedSafeOnboardingStatus (#122), prefer that call.
 */
export function useNestedSafeOnboarding(
  sdk: ZyfaiSDK | null,
  parentAddress: string | undefined,
  chainId: SupportedChainId,
  isSdkLinked: boolean,
) {
  const [hydration, setHydration] = useState<OnboardingHydration>("idle");
  const [hydrationError, setHydrationError] = useState<string | null>(null);
  const [onboarding, setOnboarding] = useState<NestedOnboardingStatus | null>(
    null,
  );

  const refresh = useCallback(async () => {
    if (!sdk || !parentAddress) {
      setOnboarding(null);
      setHydration("idle");
      setHydrationError(null);
      return;
    }
    if (!isSdkLinked) {
      setOnboarding(null);
      setHydration("awaiting-link");
      setHydrationError(null);
      return;
    }
    setHydration("loading");
    setHydrationError(null);
    try {
      if (typeof sdk.getNestedSafeOnboardingStatus === "function") {
        const result = await sdk.getNestedSafeOnboardingStatus(
          parentAddress,
          chainId,
        );
        setOnboarding(fromSdkOnboardingStatus(result.status));
        setHydration("ready");
        return;
      }

      let child: SmartWalletResponse | null = null;
      let childRegistered = false;
      let childDeployed = false;
      try {
        child = await sdk.getSmartWalletAddress(parentAddress, chainId);
        childRegistered = true;
        childDeployed = child.isDeployed;
      } catch (error) {
        const message = (error as Error).message;
        if (message !== "NESTED_CHILD_UNREGISTERED") {
          throw error;
        }
      }

      let sessionActive = false;
      try {
        const details = await sdk.getUserDetails("USDC");
        sessionActive = Boolean(details.hasActiveSessionKey);
      } catch {
        // Profile may be missing before first deploy.
      }

      let hasPortfolioBalance = false;
      if (childRegistered) {
        try {
          const portfolio = await sdk.getPortfolio(parentAddress);
          hasPortfolioBalance = portfolioHasWithdrawableBalance(
            portfolio.portfolio,
          );
        } catch {
          // Optional for early onboarding steps.
        }
      }

      setOnboarding(
        buildOnboardingStatus(
          {
            isNestedOwner: true,
            childRegistered,
            childDeployed,
            sessionActive:
              sessionActive && childDeployed && childRegistered,
            hasPortfolioBalance,
          },
          child,
        ),
      );
      setHydration("ready");
    } catch (error) {
      const message = (error as Error).message;
      setHydrationError(message);
      setHydration("error");
    }
  }, [sdk, parentAddress, chainId, isSdkLinked]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const child: SmartWalletResponse | null = onboarding?.child ?? null;

  return {
    hydration,
    hydrationError,
    onboarding,
    child,
    refresh,
    deployed: Boolean(onboarding?.childDeployed),
    registered: Boolean(onboarding?.sessionActive),
    hasWithdrawableBalance: Boolean(onboarding?.hasPortfolioBalance),
    suggestedStep: onboarding?.suggestedStep ?? null,
  };
}