// Pop-up messages after an action ("Clan created", errors). AREDL uses react-toastify with
// <ToastContainer theme="dark" position="bottom-right" />, so this is the same library and settings.
import { ToastContainer, toast as tt } from "react-toastify";

export function toast(text: string, bad = false) {
  if (bad) tt.error(text); else tt.success(text);
}
export function Toaster() {
  return <ToastContainer theme="dark" position="bottom-right" />;
}
