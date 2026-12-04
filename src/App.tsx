import { SdkProvider } from "./context/SdkContext";
import { Header } from "./components/Header";
import { StatusBar } from "./components/StatusBar";
import { ChainSelector } from "./components/ChainSelector";

// ── Core (Smart wallet lookup → Deposit / Withdraw; onboarding via depositFunds) ──
import { NestedSafePanel } from "./components/NestedSafePanel";
import { SmartWalletPanel } from "./components/SmartWalletPanel";
import { DepositWithdrawPanel } from "./components/DepositWithdrawPanel";

// ── Earnings ──
import { EarningsPanel } from "./components/EarningsPanel";

// ── User details, profile & configuration ──
import { UserDetailsPanel } from "./components/UserDetailsPanel";
import { AdvancedProfilePanel } from "./components/AdvancedProfilePanel";
import { ProtocolManagementPanel } from "./components/ProtocolManagementPanel";
import { PoolCustomizationPanel } from "./components/PoolCustomizationPanel";
import { IdentityRegistryPanel } from "./components/IdentityRegistryPanel";

// ── Data & analytics ──
import { PositionsPanel } from "./components/PositionsPanel";
import { YieldOpportunitiesPanel } from "./components/YieldOpportunitiesPanel";
import { OpportunitiesRiskPanel } from "./components/OpportunitiesRiskPanel";
import { RebalancePanel } from "./components/RebalancePanel";
import { SimulateBestPositionsPanel } from "./components/SimulateBestPositionsPanel";

// ── Platform-wide stats & SDK key info ──
import { PlatformStatsPanel } from "./components/PlatformStatsPanel";
import { SdkKeyInfoPanel } from "./components/SdkKeyInfoPanel";
import { ActiveWalletsPanel } from "./components/ActiveWalletsPanel";
import { FirstTopupHistoryPanel } from "./components/FirstTopupHistoryPanel";
// import { Vault } from "./components/Vault";

// ---------------------------------------------------------------------------
// Main App layout
// ---------------------------------------------------------------------------

export default function App() {
  return (
    <SdkProvider>
      <div className="flex flex-col gap-6">

        {/* ── Header & status ── */}
        <Header />
        <StatusBar />
        <ChainSelector />

        {/* <Vault /> */}


        <SectionTitle>Nested Safe</SectionTitle>
        <NestedSafePanel />

        {/* ── 1. Deposit / Withdraw (first deposit onboards Safe + session) ── */}
        <SectionTitle>Deposit & Withdraw</SectionTitle>
        <DepositWithdrawPanel />

        {/* ── 2. Smart wallet lookup ── */}
        <SectionTitle>Smart Wallet</SectionTitle>
        <SmartWalletPanel />

        {/* ── 3. Earnings ── */}
        <SectionTitle>Earnings</SectionTitle>
        <EarningsPanel />

        {/* ── 4. User details, configuration & splitting ── */}
        <SectionTitle>User Details & Configuration</SectionTitle>
        <UserDetailsPanel />
        <AdvancedProfilePanel />
        <ProtocolManagementPanel />
        <PoolCustomizationPanel />
        <IdentityRegistryPanel />

        {/* ── 6. Positions & Portfolio ── */}
        <SectionTitle>Positions & Portfolio</SectionTitle>
        <PositionsPanel />

        {/* ── 7. Yield opportunities & risk ── */}
        <SectionTitle>Yield Opportunities & Risk</SectionTitle>
        <YieldOpportunitiesPanel />
        <OpportunitiesRiskPanel />
        <SimulateBestPositionsPanel />
        <RebalancePanel />

        {/* ── 8. Platform stats & SDK info ── */}
        <SectionTitle>Platform Stats & SDK Info</SectionTitle>
        <PlatformStatsPanel />
        <SdkKeyInfoPanel />
        <ActiveWalletsPanel />
        <FirstTopupHistoryPanel />
      </div>
    </SdkProvider>
  );
}

// ---------------------------------------------------------------------------
// Small helper for visual section headings
// ---------------------------------------------------------------------------

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mt-4 border-b border-dark-600 pb-2 text-lg font-bold tracking-wide text-slate-300 uppercase">
      {children}
    </h2>
  );
}
