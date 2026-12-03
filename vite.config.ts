import fs from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(() => {
  const cwd = process.cwd();
  const linkedSdk = path.resolve(cwd, "../zyfai-sdk");
  const linkedSdkEntry = path.join(linkedSdk, "dist/index.mjs");
  // Sibling dist overrides the installed package. Opt in only for local SDK work.
  const useLinkedSdk =
    process.env.LINK_ZYFAI_SDK === "1" && fs.existsSync(linkedSdkEntry);

  return {
    plugins: [tailwindcss(), react()],
    resolve: {
      ...(useLinkedSdk
        ? {
            alias: {
              "@zyfai/sdk": linkedSdkEntry,
            },
          }
        : {}),
      dedupe: ["viem", "wagmi", "@tanstack/react-query"],
    },
    optimizeDeps: {
      include: [
        "@wagmi/core",
        "@wagmi/core/query",
        "wagmi",
        "wagmi/connectors",
        "viem",
        "abitype",
        "ox",
        "use-sync-external-store/shim/with-selector.js",
        "@reown/appkit",
        "@reown/appkit/react",
        "@reown/appkit-adapter-wagmi",
        "@reown/appkit-common",
        "@reown/appkit-controllers",
        "@reown/appkit-ui",
        "@reown/appkit-utils",
        "@tanstack/react-query",
        "buffer",
      ],
    },
    server: {
      port: 4004,
      host: "localhost",
      fs: {
        allow: useLinkedSdk ? [cwd, linkedSdk] : [cwd],
      },
    },
  };
});