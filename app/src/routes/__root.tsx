/// <reference types="vite/client" />
import { ErrorPage, NotFound } from "../components/NotFound";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../lib/query";
import type { ReactNode } from "react";
import { HeadContent, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";
import "../styles.css";
import { Background } from "../components/Background";
import { Toaster } from "../components/Toaster";
import { TipProvider } from "../components/SettingsDialog";
import { Header } from "../components/Header";
import { Footer } from "../components/Footer";
import { AuthProvider } from "../lib/auth";
import { useEffect, useState } from "react";
import { applyTheme, readTheme } from "../lib/theme";
import { useShowToastParam } from "../lib/authToast";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { title: "The Timmylist" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { charSet: "utf-8" },
      { name: "robots", content: "index, follow" },
    ],
    links: [
      { rel: "icon", href: "/icon-192.png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preload", href: "/assets/fonts/poppins-latin-400-normal.woff2", as: "font", type: "font/woff2", crossOrigin: "anonymous" },
    ],
  }),
  shellComponent: Shell,
  component: Layout,
  notFoundComponent: () => <NotFound />,
  errorComponent: ({ error }) => <ErrorPage error={error} />,
});

function Shell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

// shows AREDL's ?showToast= pop-ups (needs the router, so it sits inside the layout)
function ShowToastParam() { useShowToastParam(); return null; }

function Layout() {
  // The page shell is pre-rendered for "/" and React keeps its attributes when the app starts on another page, so the
  // header and footer are drawn once more after start-up; then the link to the page you're on is marked "active" like on AREDL.
  const [live, setLive] = useState(false);
  useEffect(() => setLive(true), []);
  // A tab left open through several updates can ask for a page file that no longer exists, and right after an update a new file can take
  // a few seconds to be everywhere: the page loads again, waiting a little longer each time, up to five times in a minute.
  useEffect(() => {
    const f = (e: Event) => {
      let tries: number[]; try { const v = JSON.parse(sessionStorage.getItem("tml-reload") || "[]"); tries = Array.isArray(v) ? v.filter((x) => Date.now() - x < 60_000) : []; } catch { return; }
      if (tries.length >= 5) return;
      e.preventDefault();
      try { sessionStorage.setItem("tml-reload", JSON.stringify([...tries, Date.now()])); } catch { return; }
      setTimeout(() => location.reload(), tries.length * 1500);
    };
    window.addEventListener("vite:preloadError", f);
    return () => window.removeEventListener("vite:preloadError", f);
  }, []);
  useEffect(() => { applyTheme(readTheme()); }, []);
  return (
    <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TipProvider>
      <Background />
      <Toaster />
      <ShowToastParam />
      <div className="flex min-h-dvh flex-col">
        <div className="mx-2 md:mx-10 mb-4 flex-1">
          <Header key={live ? "live" : "shell"} />
          <Outlet />
        </div>
        <Footer key={live ? "live" : "shell"} />
      </div>
      </TipProvider>
    </AuthProvider>
    </QueryClientProvider>
  );
}

