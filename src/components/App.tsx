"use client";

import { useEffect, useState } from "react";
import { SESSION_KEY } from "@/lib/auth";
import { StoreProvider } from "@/lib/store";
import Login from "./Login";
import { SensorsProvider } from "./sensors";
import Shell from "./Shell";

function usePwa() {
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      (window as unknown as { __aetherInstall: Event }).__aetherInstall = e;
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      const cacheLoaded = () => {
        const urls = performance
          .getEntriesByType("resource")
          .map((r) => r.name)
          .filter((n) => n.startsWith(location.origin) && !n.includes("/api/"));
        navigator.serviceWorker.ready.then((reg) => reg.active?.postMessage({ type: "CACHE_URLS", urls: [...urls, location.origin + "/"] }));
      };
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => setTimeout(cacheLoaded, 1500))
        .catch(() => undefined);
    }
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
}

export default function App() {
  const [user, setUser] = useState<string | null | undefined>(undefined);
  usePwa();

  useEffect(() => {
    setUser(localStorage.getItem(SESSION_KEY));
  }, []);

  if (user === undefined) return <div className="min-h-dvh" />;
  if (!user) return <Login onDone={(u) => setUser(u)} />;
  return (
    <StoreProvider key={user} username={user}>
      <SensorsProvider>
        <Shell />
      </SensorsProvider>
    </StoreProvider>
  );
}
