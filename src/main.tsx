import { Buffer } from "buffer";
import { StrictMode } from "react";

if (typeof globalThis.Buffer === "undefined") {
  globalThis.Buffer = Buffer;
}
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { NestedSafePage } from "./pages/NestedSafeWalkthrough.tsx";
import { Web3Provider } from "./providers/Web3Provider.tsx";

const path = window.location.pathname.replace(/\/$/, "") || "/";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Web3Provider>
      {path === "/nested-safe" ? <NestedSafePage /> : <App />}
    </Web3Provider>
  </StrictMode>
);
