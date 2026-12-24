// Pop-up messages after an action ("Clan created", errors). AREDL uses react-toastify with
// <ToastContainer theme="dark" position="bottom-right" />, so this is the same library and settings.
import { ToastContainer, toast as tt } from "react-toastify";

// bad = true for an error; "info" and "warn" give react-toastify's info and warning styles
export function toast(text: string, bad: boolean | "info" | "warn" = false) {
  if (bad === "info") tt.info(text); else if (bad === "warn") tt.warn(text); else if (bad) tt.error(text); else tt.success(text);
}
export function Toaster() {
  return <ToastContainer theme="dark" position="bottom-right" />;
}
