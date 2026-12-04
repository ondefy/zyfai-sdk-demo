/**
 * Links for the /nested-safe walkthrough: @zyfai/sdk sources and public docs.
 * Line numbers track zyfai-sdk `main` (ZyfaiSDK.ts).
 */
const SDK_FILE = "src/core/ZyfaiSDK.ts";
const SDK_REPO = "https://github.com/ondefy/zyfai-sdk/blob/main";
const DEMO_SDK_CTX =
  "https://github.com/ondefy/zyfai-sdk-demo/blob/main/src/context/SdkContext.tsx";
const DEMO_ONBOARDING =
  "https://github.com/ondefy/zyfai-sdk-demo/blob/main/src/nested-safe/useNestedSafeOnboarding.ts";

export type NestedWalkthroughStepId =
  | "connect"
  | "deploy"
  | "register"
  | "deposit"
  | "withdraw";

export type SdkStepRef = {
  id: NestedWalkthroughStepId;
  title: string;
  summary: string;
  demoCall: string;
  sdkMethod: string;
  sdkLines: string;
  /** Extra SDK entry (deploy helper, hydration, etc.) */
  sdkExtra?: { label: string; href: string };
  demoHref?: string;
  /** When the walkthrough badges / account panel use SDK onboarding status for this step. */
  onboardingStatusNote?: string;
  docsHref: string;
  docsLabel?: string;
};

export { DEMO_ONBOARDING };

function sdkLine(line: number): string {
  return `${SDK_REPO}/${SDK_FILE}#L${line}`;
}

/** @zyfai/sdk nested walkthrough status (badges / account panel). */
export const SDK_NESTED_ONBOARDING_STATUS = sdkLine(1729);

const DOCS_NESTED = "https://docs.zyf.ai/docs/sdk/nested-safe-deposit";
const DOCS_QUICKSTART = "https://docs.zyf.ai/docs/sdk/agent-quickstart";

export const NESTED_SAFE_STEP_REFS: Record<NestedWalkthroughStepId, SdkStepRef> =
  {
    connect: {
      id: "connect",
      title: "Connect parent Safe",
      summary:
        "WalletConnect exposes an EIP-1193 provider for the parent Safe. SIWE runs as that address, not an owner EOA.",
      demoCall: "connector.getProvider() → sdk.connectAccount(provider, chainId)",
      sdkMethod: "connectAccount",
      sdkLines: sdkLine(1146),
      demoHref: `${DEMO_SDK_CTX}#L120`,
      onboardingStatusNote:
        "Steps 2–5 and the account state panel hydrate from getNestedSafeOnboardingStatus after connectAccount (SIWE) sets isSdkLinked.",
      docsHref: `${DOCS_NESTED}#choose-how-to-connect`,
      docsLabel: "Nested Safe: connect",
    },
    deploy: {
      id: "deploy",
      title: "Deploy child",
      summary:
        "Nested owners use execution API safe-deploy with EIP-712 (typed-data), not a raw userOp personal_sign from Safe{Wallet}.",
      demoCall: "sdk.deploySafe(parent, chainId)",
      sdkMethod: "deploySafe",
      sdkLines: sdkLine(1725),
      sdkExtra: {
        label: "deploySafeAccount (intent signing)",
        href: `${SDK_REPO}/${SDK_FILE}#L1439`,
      },
      onboardingStatusNote:
        "Done/suggested badges: status.childDeployed and status.suggestedStep from getNestedSafeOnboardingStatus.",
      docsHref: DOCS_QUICKSTART,
      docsLabel: "SDK quickstart",
    },
    register: {
      id: "register",
      title: "Register session",
      summary:
        "Enables the agent session on the child (intent enable when needed), then POST session-keys/add with chainId only.",
      demoCall: "sdk.createSessionKey(parent, chainId)",
      sdkMethod: "createSessionKey",
      sdkLines: sdkLine(1966),
      sdkExtra: {
        label: "getUserDetails (session active)",
        href: sdkLine(5075),
      },
      onboardingStatusNote:
        "Done/suggested badges: status.sessionActive and status.suggestedStep from getNestedSafeOnboardingStatus.",
      docsHref: `${DOCS_NESTED}#multisig-parents-eg-2-of-4-where-the-second-signature-goes`,
      docsLabel: "Session key flow",
    },
    deposit: {
      id: "deposit",
      title: "Deposit from parent",
      summary:
        "Parent Safe proposes ERC-20 transfer into the child Zyfai Safe. Pass the parent as userAddress.",
      demoCall: "sdk.sendDeposit(parent, chainId, amount, asset)",
      sdkMethod: "sendDeposit",
      sdkLines: sdkLine(3152),
      sdkExtra: {
        label: "getNestedSafeOnboardingStatus",
        href: SDK_NESTED_ONBOARDING_STATUS,
      },
      onboardingStatusNote:
        "Walkthrough gating uses status.hasPortfolioBalance and status.suggestedStep from getNestedSafeOnboardingStatus (not only this button).",
      docsHref: DOCS_NESTED,
      docsLabel: "Nested Safe deposits",
    },
    withdraw: {
      id: "withdraw",
      title: "Withdraw",
      summary:
        "Session key submits withdraw; parent does not sign. Uses getPortfolio to detect an existing balance.",
      demoCall: "sdk.withdrawFunds(parent, chainId, amount, asset)",
      sdkMethod: "withdrawFunds",
      sdkLines: sdkLine(4690),
      sdkExtra: {
        label: "getPortfolio (balance gate)",
        href: sdkLine(5003),
      },
      onboardingStatusNote:
        "Account panel and badges: status.hasPortfolioBalance from getNestedSafeOnboardingStatus (SDK also calls getPortfolio inside that method).",
      docsHref: DOCS_NESTED,
      docsLabel: "Nested Safe (withdraw)",
    },
  };

export const NESTED_SAFE_FLOW_SUMMARY =
  "Partner path: connect the client Safe as userAddress, deploy the Rhinestone child with typed data, register the session key, fund from the parent, then withdraw via the agent session.";