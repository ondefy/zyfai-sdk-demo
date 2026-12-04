import { useCallback, useEffect, useState } from "react";
import type { SmartWalletResponse, SupportedChainId, ZyfaiSDK } from "@zyfai/sdk";
import {
  buildOnboardingStatus,
  portfolioHasWithdrawableBalance,
  type NestedOnboardingStatus,
} from "./onboarding-state";

export type OnboardingHydration = "idle" | "loading" | "ready" | "error";

/**
 * Hydrates nested walkthrough state from public SDK methods.
 * After @zyfai/sdk ships getNestedSafeOnboardingStatus (#122), prefer that call.
 */
export function useNestedSafeOnboarding(
  sdk: ZyfaiSDK | null,
  parentAddress: string | undefined,
  chainId: SupportedChainId,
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
    setHydration("loading");
    setHydrationError(null);
    try {
      const getStatus = (
        sdk as ZyfaiSDK & {
          getNestedSafeOnboardingStatus?: (
            user: string,
            chain: SupportedChainId,
          ) => Promise<{ status: NestedOnboardingStatus }>;
        }
      ).getNestedSafeOnboardingStatus;
      if (getStatus) {
        const result = await getStatus(parentAddress, chainId);
        setOnboarding(result.status);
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
  }, [sdk, parentAddress, chainId]);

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