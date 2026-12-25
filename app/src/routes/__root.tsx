/// <reference types="vite/client" />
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
import { CircleQuestionMark } from "lucide-react";
import { applyTheme, readTheme } from "../lib/theme";
import { useShowToastParam } from "../lib/authToast";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "The Timmylist | Hardest Timmy Levels in Geometry Dash, Ranked" },
      { name: "description", content: "A ranked list of the hardest Timmy levels in Geometry Dash, with records and a points leaderboard." },
      { name: "theme-color", content: "#1b1a1e" },
    ],
    links: [
      { rel: "icon", href: "/icon-192.png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preload", href: "/assets/fonts/poppins-latin-400-normal.woff2", as: "font", type: "font/woff2", crossOrigin: "anonymous" },
    ],
  }),
  shellComponent: Shell,
  component: Layout,
  notFoundComponent: NotFound,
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
  useEffect(() => { applyTheme(readTheme()); try { document.documentElement.classList.toggle("no-thumbs", localStorage.getItem("tml-thumbs") === "0"); document.documentElement.classList.toggle("no-recdetails", localStorage.getItem("tml-recdetails") === "0"); } catch { /* ignore */ } }, []);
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

// AREDL's "Not Found" page, exactly
function NotFound() {
  return (
    <div className="bg-background-dark w-full min-h-[calc(100vh-150px)] p-4 rounded-2xl flex flex-col items-center justify-center">
      <div className="gap-2 flex flex-col items-center justify-center">
        <div className="flex gap-2 w-full self-center items-center justify-center m-auto flex-row">
          <CircleQuestionMark size={48} className="text-primary" aria-hidden="true" />
          <div className="border-l-2 border-secondary-light p-2">
            <p className="text-2xl text-secondary-foreground">Not Found</p>
          </div>
        </div>
      </div>
    </div>
  );
}
