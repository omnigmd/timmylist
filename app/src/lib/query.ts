// TanStack Query, the data cache AREDL uses: every read from /api/v2 goes through one QueryClient, so a page
// you open again shows at once from the cache (and is refetched in the background after 30 seconds).
import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: { queries: {
    staleTime: 30_000, gcTime: 5 * 60_000, refetchOnWindowFocus: false, refetchOnReconnect: false, retryDelay: 1000,
    // like AREDL: up to two more tries, but something that does not exist, or "slow down", is not asked again
    retry: (n, e) => ![404, 429].includes((e as { status?: number })?.status ?? 0) && n < 2,
  } },
});

// after anything is saved, forget cached reads so no page shows data from before the change
let saved = 0, since = 0;
export function clearReads(/** the server's clock */ time?: number) { saved = Date.now(); since = time || saved; queryClient.removeQueries({ queryKey: ["v2"] }); }
/** when something was saved here less than a minute ago: that time (the browser and other servers may still have older answers), otherwise 0 */
export const justSaved = () => (Date.now() - saved < 60_000 ? since : 0);
