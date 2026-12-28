// Pop-up messages after an action ("Clan created", errors). AREDL uses react-toastify with
// <ToastContainer theme="dark" position="bottom-right" />, so this is the same library and settings.
import { ToastContainer, toast as tt } from "react-toastify";

// bad = true for an error; "info" and "warn" give react-toastify's info and warning styles; ms = how long it stays (5 seconds normally)
export function toast(text: string, bad: boolean | "info" | "warn" = false, ms?: number) {
  const o = ms ? { autoClose: ms } : undefined;
  if (bad === "info") tt.info(text, o); else if (bad === "warn") tt.warn(text, o); else if (bad) tt.error(text, o); else tt.success(text, o);
}

/** AREDL's action pop-ups (its useMutation "toastMessages"): a loading pop-up while the action runs (10s at most),
 *  which turns into the success message (5s) or the error prefix + the server's reason, "Unknown error" if none (10s).
 *  With no loading message AREDL shows nothing at all. `fn` returns { ok, message } like our API calls (or throws). */
export type ToastMessages<R> = { loading?: string; error?: string; success?: string | ((r: R) => string) };
export async function act<R extends { ok?: boolean; message?: string }>(m: ToastMessages<R>, fn: () => Promise<R>): Promise<R> {
  const id = m.loading ? tt.loading(m.loading, { autoClose: 10000 }) : null;
  let r: R;
  try { r = await fn(); } catch (e) { r = { ok: false, message: (e as Error)?.message || "" } as R; }
  if (id != null) {
    if (r.ok === false) { if (m.error != null) tt.update(id, { render: m.error + (r.message || "Unknown error"), type: "error", isLoading: false, autoClose: 10000 }); }
    else if (m.success) tt.update(id, { render: typeof m.success === "function" ? m.success(r) : m.success, type: "success", isLoading: false, autoClose: 5000 });
  }
  return r;
}

export function Toaster() {
  return <ToastContainer theme="dark" position="bottom-right" />;
}
