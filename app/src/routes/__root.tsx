/// <reference types="vite/client" />
import type { ReactNode } from "react";
import { HeadContent, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";
import "../styles.css";
import { Background } from "../components/Background";
import { Header } from "../components/Header";
import { Footer } from "../components/Footer";
import { AuthProvider } from "../lib/auth";
import { useEffect } from "react";
import { applyTheme, readTheme } from "../lib/theme";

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

function Layout() {
  useEffect(() => { applyTheme(readTheme()); try { document.documentElement.classList.toggle("no-thumbs", localStorage.getItem("tml-thumbs") === "0"); } catch { /* ignore */ } }, []);
  return (
    <AuthProvider>
      <Background />
      <div className="flex min-h-dvh flex-col">
        <div className="mx-2 md:mx-10 mb-4 flex-1">
          <Header />
          <Outlet />
        </div>
        <Footer />
      </div>
    </AuthProvider>
  );
}

function NotFound() {
  return (
    <div className="p-4">
      <section className="p-8 rounded-xl bg-background-darker text-center">
        <h2 className="text-2xl font-bold mb-4">PAGE NOT FOUND</h2>
        <p className="text-secondary-light">This page doesn&apos;t exist (yet). It might still be on the <a className="underline hover:text-primary" href="/classic">classic site</a>.</p>
      </section>
    </div>
  );
}
