/* eslint-disable react-hooks/set-state-in-effect */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import type { Address } from "viem";
import { useAccount, useDisconnect } from "wagmi";
import { useAppKit } from "@reown/appkit/react";
import { ZyfaiSDK } from "@zyfai/sdk";
import type {
  Protocol,
  SmartWalletResponse,
  SupportedChainId,
  UpdateUserProfileResponse,
} from "@zyfai/sdk";
import { isSupportedChain } from "../utils/formatters";

export type ProfileAsset = "USDC" | "WETH";

// ---------------------------------------------------------------------------
// Context shape
// ---------------------------------------------------------------------------

interface SdkContextValue {
  // SDK instance
  sdk: ZyfaiSDK | null;

  // Wagmi / wallet
  address: `0x${string}` | undefined;
  isConnected: boolean;
  /** True after connectAccount + SIWE succeeded for the current wagmi session. */
  isSdkLinked: boolean;

  // UI state
  status: string;
  setStatus: (s: string) => void;
  isBusy: boolean;
  setIsBusy: (b: boolean) => void;
  selectedChain: SupportedChainId;
  setSelectedChain: (c: SupportedChainId) => void;

  // Shared data (used by multiple panels)
  walletInfo: SmartWalletResponse | null;
  setWalletInfo: (w: SmartWalletResponse | null) => void;
  userDetails: UpdateUserProfileResponse | null;
  setUserDetails: (u: UpdateUserProfileResponse | null) => void;
  protocols: Protocol[];
  setProtocols: (p: Protocol[]) => void;

  /** Which asset profile getUserDetails / updateUserProfile target (USDC vs WETH). */
  profileAsset: ProfileAsset;
  selectProfileAsset: (asset: ProfileAsset) => Promise<void>;

  // Helpers
  ensureSdk: () => boolean;
  ensureWallet: () => boolean;
  refreshUserDetails: () => Promise<void>;

  // Wallet actions
  disconnectWallet: () => void;
  openModal: () => void;
}

const SdkContext = createContext<SdkContextValue | null>(null);

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

const DEFAULT_CHAIN: SupportedChainId = 8453;

/** Serialize connectAccount across React StrictMode double mounts. */
let connectAccountFlight: {
  key: string;
  promise: Promise<Address>;
} | null = null;

export function SdkProvider({ children }: PropsWithChildren) {
  const { address, chain, isConnected, connector } = useAccount();
  const { disconnect } = useDisconnect();
  const { open } = useAppKit();

  // UI
  const [status, setStatus] = useState("Connect a wallet to begin");
  const [isBusy, setIsBusy] = useState(false);
  const [selectedChain, setSelectedChain] =
    useState<SupportedChainId>(DEFAULT_CHAIN);

  // Shared data
  const [walletInfo, setWalletInfo] = useState<SmartWalletResponse | null>(
    null
  );
  const [userDetails, setUserDetails] = useState<UpdateUserProfileResponse | null>(
    null
  );
  const [protocols, setProtocols] = useState<Protocol[]>([]);
  const [profileAsset, setProfileAsset] = useState<ProfileAsset>("USDC");
  const [isSdkLinked, setIsSdkLinked] = useState(false);

  // SDK instance (stable across renders)
  const sdk = useMemo(() => {
    const apiKey = import.meta.env.VITE_ZYFAI_API_KEY;
    if (!apiKey) {
      console.warn("Set VITE_ZYFAI_API_KEY to use the SDK.");
      return null;
    }
    const executionApiUrl = import.meta.env.VITE_ZYFAI_EXECUTION_API_URL;
    const dataApiUrl = import.meta.env.VITE_ZYFAI_DATA_API_URL;
    return new ZyfaiSDK({
      apiKey,
      referralSource: "openclaw",
      ...(executionApiUrl ? { executionApiUrl } : {}),
      ...(dataApiUrl ? { dataApiUrl } : {}),
    });
  }, []);

  // Sync chain when wallet changes network
  useEffect(() => {
    if (!address || !isConnected || !chain) return;
    if (isSupportedChain(chain.id)) {
      setSelectedChain(chain.id);
    }
  }, [address, isConnected, chain]);

  // Link EIP-1193 provider (Safe WC path) — not the wagmi WalletClient clone.
  useEffect(() => {
    if (!sdk || !address || !isConnected || !connector) return;
    let active = true;
    const rawChainId = chain?.id ?? selectedChain;
    const chainId: SupportedChainId = isSupportedChain(rawChainId)
      ? rawChainId
      : DEFAULT_CHAIN;

    void (async () => {
      const linkKey = `${address}:${chainId}`;
      setIsSdkLinked(false);
      setStatus("Linking wallet to Zyfai SDK… (approve SIWE in the connected wallet)");
      try {
        let flight =
          connectAccountFlight?.key === linkKey
            ? connectAccountFlight.promise
            : null;
        if (!flight) {
          const provider = await connector.getProvider();
          flight = sdk.connectAccount(provider, chainId);
          connectAccountFlight = { key: linkKey, promise: flight };
          void flight.finally(() => {
            if (connectAccountFlight?.promise === flight) {
              connectAccountFlight = null;
            }
          });
        }
        await flight;
        setIsSdkLinked(true);
        if (active) {
          setStatus("Wallet ready. You can now use Zyfai.");
        }
        try {
          const res = await sdk.getSmartWalletAddress(address, chainId);
          if (active && res.address) {
            setWalletInfo(res);
          }
        } catch {
          // No Safe assigned yet (expected before first deposit)
        }
      } catch (err) {
        setIsSdkLinked(false);
        if (active) {
          setStatus(`Failed to connect wallet: ${(err as Error).message}`);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [sdk, address, isConnected, connector, chain?.id, selectedChain]);

  // User details often already include smartWallet — keep walletInfo in sync
  useEffect(() => {
    if (!userDetails?.smartWallet) return;
    setWalletInfo((prev) => {
      if (prev?.address === userDetails.smartWallet) return prev;
      return {
        address: userDetails.smartWallet!,
        isDeployed: prev?.isDeployed ?? true,
        isOwner: prev?.isOwner ?? true,
      };
    });
  }, [userDetails?.smartWallet]);

  // Helpers
  const ensureSdk = () => {
    if (!sdk) {
      setStatus("Missing env vars. Set VITE_ZYFAI_API_KEY.");
      return false;
    }
    return true;
  };

  const ensureWallet = () => {
    if (!ensureSdk()) return false;
    if (!address) {
      setStatus("Please connect a wallet first.");
      return false;
    }
    return true;
  };

  const selectProfileAsset = useCallback(
    async (asset: ProfileAsset) => {
      setProfileAsset(asset);
      if (!sdk) return;
      try {
        const res = await sdk.getUserDetails(asset);
        setUserDetails(res);
      } catch {
        // silent
      }
    },
    [sdk]
  );

  const refreshUserDetails = useCallback(async () => {
    if (!sdk) return;
    try {
      const res = await sdk.getUserDetails(profileAsset);
      setUserDetails(res);
    } catch {
      // silent
    }
  }, [sdk, profileAsset]);

  const disconnectWallet = () => {
    void sdk?.disconnectAccount();
    setIsSdkLinked(false);
    connectAccountFlight = null;
    disconnect();
    setWalletInfo(null);
    setUserDetails(null);
    setProtocols([]);
    setProfileAsset("USDC");
    setStatus("Wallet disconnected.");
  };

  const openModal = () => open?.();

  const value: SdkContextValue = {
    sdk,
    address,
    isConnected,
    isSdkLinked,
    status,
    setStatus,
    isBusy,
    setIsBusy,
    selectedChain,
    setSelectedChain,
    walletInfo,
    setWalletInfo,
    userDetails,
    setUserDetails,
    protocols,
    setProtocols,
    profileAsset,
    selectProfileAsset,
    ensureSdk,
    ensureWallet,
    refreshUserDetails,
    disconnectWallet,
    openModal,
  };

  return <SdkContext.Provider value={value}>{children}</SdkContext.Provider>;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

// eslint-disable-next-line react-refresh/only-export-components
export function useSdk() {
  const ctx = useContext(SdkContext);
  if (!ctx) throw new Error("useSdk must be used within <SdkProvider>");
  return ctx;
}
