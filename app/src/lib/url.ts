// AREDL keeps every tab, search, filter and page number in the address, so refresh, back and shared links show the same view.
// Values equal to the default are left out. "list" (classic / platformer) is shared by all pages.
import { useCallback, useMemo } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";

type Q = Record<string, unknown>;
export type Mode = "classic" | "platformer";

/** Merge a patch into the address; undefined, "" and empty objects are removed. With push the Back button returns to the view before
    (AREDL does that on the leaderboard, the submissions and a level's records). */
export function useSetUrl(push = false) {
  const router = useRouter();
  return useCallback((patch: Q | ((old: Q) => Q)) => {
    const old = router.latestLocation.search as Q, p = typeof patch === "function" ? patch(old) : patch;
    const next: Q = { ...old, ...p };
    for (const k of Object.keys(next)) { const v = next[k]; if (v === undefined || v === null || v === "" || (typeof v === "object" && !Object.keys(v as object).length)) delete next[k]; }
    router.navigate({ to: ".", search: () => next, replace: !push, resetScroll: false } as never);
  }, [router, push]);
}

/** One value kept in the address. `ok` turns whatever is there into a valid value (or undefined for the default). */
export function useUrl<T>(key: string, def: T, ok: (v: unknown) => T | undefined, push = false): [T, (v: T | ((old: T) => T), also?: Q) => void] {
  const raw = useRouterState({ select: (s) => (s.location.search as Q)[key] });
  const id = JSON.stringify(raw);
  const value = useMemo(() => ok(raw) ?? def, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const setUrl = useSetUrl(push), d = JSON.stringify(def);
  const set = useCallback((v: T | ((old: T) => T), also?: Q) => setUrl((old) => {
    const n = typeof v === "function" ? (v as (o: T) => T)(ok(old[key]) ?? def) : v;
    return { ...also, [key]: JSON.stringify(n) === d ? undefined : n };
  }), [setUrl, key, d]); // eslint-disable-line react-hooks/exhaustive-deps
  return [value, set];
}

export const oneOf = <T extends string>(...all: T[]) => (v: unknown) => (all.includes(v as T) ? (v as T) : undefined);
export const text = (max = 100) => (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).slice(0, max) : undefined);
export const pageNo = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) >= 1 ? Number(v) : undefined);
export const useList = (push = false) => useUrl<Mode>("list", "classic", oneOf("classic", "platformer"), push);
/** For links: keep only classic / platformer, like AREDL. */
export const keepList = ((old: Q) => (old.list === "platformer" ? { list: "platformer" } : {})) as never;
/** Where the guideline texts of a list are kept (AREDL's folder names) */
export const guidelineFiles = (list: Mode) => "/guideline_files/" + (list === "platformer" ? "Platformer" : "Classic") + "/";
