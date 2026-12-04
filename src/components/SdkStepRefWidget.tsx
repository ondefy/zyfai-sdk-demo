import type { ReactNode } from "react";
import type { SdkStepRef } from "../nested-safe/sdk-step-refs";
import {
  DEMO_ONBOARDING,
  SDK_NESTED_ONBOARDING_STATUS,
} from "../nested-safe/sdk-step-refs";

function IconBox({ children }: { children: ReactNode }) {
  return (
    <span
      className="flex size-7 shrink-0 items-center justify-center rounded-md border border-slate-600/60 bg-slate-900/80 text-slate-400"
      aria-hidden
    >
      {children}
    </span>
  );
}

function SdkIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M16 18l6-6-6-6M8 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DemoIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8M12 17v4" strokeLinecap="round" />
    </svg>
  );
}

function DocsIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" strokeLinecap="round" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

function TerminalIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m4 17 6-6-6-6M12 19h8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ActivityIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ExternalLinkIcon() {
  return (
    <svg
      className="inline-block opacity-70"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <path d="M15 3h6v6M10 14 21 3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function RefLink({
  href,
  children,
  primary,
}: {
  href: string;
  children: ReactNode;
  primary?: boolean;
}) {
  return (
    <a
      className={
        primary
          ? "inline-flex items-center gap-1 font-medium text-primary-light hover:text-white"
          : "inline-flex items-center gap-1 text-slate-300 hover:text-white"
      }
      href={href}
      target="_blank"
      rel="noreferrer"
    >
      {children}
      <ExternalLinkIcon />
    </a>
  );
}

function RefCell({
  icon,
  label,
  children,
  accent,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
  accent?: boolean;
}) {
  return (
    <div
      className={`flex h-full min-w-0 flex-col gap-2 rounded-lg border px-2.5 py-2.5 ${
        accent
          ? "border-primary/30 bg-primary/5"
          : "border-slate-700/50 bg-slate-900/40"
      }`}
    >
      <div className="flex items-center gap-2">
        <IconBox>{icon}</IconBox>
        <p
          className={`text-[10px] font-semibold uppercase tracking-wide ${
            accent ? "text-primary-light" : "text-slate-500"
          }`}
        >
          {label}
        </p>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-1 text-xs leading-relaxed">
        {children}
      </div>
    </div>
  );
}

function sdkExtraIsOnboardingStatus(stepRef: SdkStepRef): boolean {
  return Boolean(
    stepRef.sdkExtra?.label.includes("getNestedSafeOnboardingStatus"),
  );
}

export function SdkStepRefWidget({ stepRef }: { stepRef: SdkStepRef }) {
  const showOnboardingSdk =
    Boolean(stepRef.onboardingStatusNote) && !sdkExtraIsOnboardingStatus(stepRef);

  return (
    <aside className="rounded-lg border border-slate-600/50 bg-gradient-to-b from-slate-950/80 to-slate-950/40 p-3.5">
      <p className="mb-3 text-sm leading-relaxed text-slate-300">{stepRef.summary}</p>

      <div className="mb-3 flex gap-2 rounded-md border border-slate-700/60 bg-slate-950 px-2.5 py-2 font-mono text-[11px] text-primary-light/95">
        <span className="pt-0.5 text-slate-500">
          <TerminalIcon />
        </span>
        <code className="break-all">{stepRef.demoCall}</code>
      </div>

      <div
        className={`grid gap-2 ${
          stepRef.onboardingStatusNote
            ? "grid-cols-2 sm:grid-cols-4"
            : "grid-cols-1 sm:grid-cols-3"
        }`}
      >
        <RefCell icon={<SdkIcon />} label="SDK">
          <RefLink href={stepRef.sdkLines} primary>
            {stepRef.sdkMethod}()
          </RefLink>
          {stepRef.sdkExtra ? (
            <RefLink href={stepRef.sdkExtra.href}>{stepRef.sdkExtra.label}</RefLink>
          ) : null}
          {showOnboardingSdk ? (
            <RefLink href={SDK_NESTED_ONBOARDING_STATUS}>
              getNestedSafeOnboardingStatus()
            </RefLink>
          ) : null}
        </RefCell>

        <RefCell icon={<DemoIcon />} label="Demo">
          {stepRef.demoHref ? (
            <RefLink href={stepRef.demoHref} primary>
              SdkContext wiring
            </RefLink>
          ) : null}
          {stepRef.onboardingStatusNote ? (
            <RefLink href={DEMO_ONBOARDING} primary={!stepRef.demoHref}>
              useNestedSafeOnboarding
            </RefLink>
          ) : null}
        </RefCell>

        <RefCell icon={<DocsIcon />} label="Docs">
          <RefLink href={stepRef.docsHref} primary>
            {stepRef.docsLabel ?? "docs.zyf.ai"}
          </RefLink>
        </RefCell>

        {stepRef.onboardingStatusNote ? (
          <RefCell icon={<ActivityIcon />} label="Onboarding UI" accent>
            <p className="text-[11px] leading-snug text-slate-400">
              {stepRef.onboardingStatusNote}
            </p>
          </RefCell>
        ) : null}
      </div>
    </aside>
  );
}