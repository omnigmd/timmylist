import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { PagePending } from "./components/Load";

export function getRouter() {
  // AREDL shows its loader while a page loads (TanStack shows it after 1s, like AREDL)
  return createRouter({ routeTree, scrollRestoration: true, getScrollRestorationKey: (l) => l.pathname + l.hash, defaultPreload: "intent", defaultPendingComponent: PagePending });
}

declare module "@tanstack/react-router" {
  interface Register { router: ReturnType<typeof getRouter> }
}
