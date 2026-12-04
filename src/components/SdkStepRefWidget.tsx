import type { SdkStepRef } from "../nested-safe/sdk-step-refs";

export function SdkStepRefWidget({ stepRef }: { stepRef: SdkStepRef }) {
  return (
    <aside className="rounded-md border border-slate-600/80 bg-slate-950/60 p-3 text-xs text-slate-400">
      <p className="mb-2 leading-relaxed text-slate-300">{stepRef.summary}</p>
      <p className="mb-2 font-mono text-[11px] text-primary-light/90">
        {stepRef.demoCall}
      </p>
      <dl className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <dt className="text-slate-500">SDK</dt>
          <dd>
            <a
              className="text-primary-light underline hover:text-white"
              href={stepRef.sdkLines}
              target="_blank"
              rel="noreferrer"
            >
              {stepRef.sdkMethod}()
            </a>
            {stepRef.sdkExtra ? (
              <>
                {" · "}
                <a
                  className="underline hover:text-white"
                  href={stepRef.sdkExtra.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  {stepRef.sdkExtra.label}
                </a>
              </>
            ) : null}
          </dd>
        </div>
        {stepRef.demoHref ? (
          <div className="flex flex-wrap items-baseline gap-x-2">
            <dt className="text-slate-500">Demo</dt>
            <dd>
              <a
                className="underline hover:text-white"
                href={stepRef.demoHref}
                target="_blank"
                rel="noreferrer"
              >
                SdkContext wiring
              </a>
            </dd>
          </div>
        ) : null}
        <div className="flex flex-wrap items-baseline gap-x-2">
          <dt className="text-slate-500">Docs</dt>
          <dd>
            <a
              className="underline hover:text-white"
              href={stepRef.docsHref}
              target="_blank"
              rel="noreferrer"
            >
              {stepRef.docsLabel ?? "docs.zyf.ai"}
            </a>
          </dd>
        </div>
      </dl>
    </aside>
  );
}