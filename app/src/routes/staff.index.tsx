import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PagePending } from "../components/Load";
import { useScope } from "../lib/staff";
import { NAV } from "../components/staff/nav";

// STAFF opens the first page you may see: the submissions, for most people
export const Route = createFileRoute("/staff/")({ component: First });
function First() {
  const { hasScope } = useScope(), nav = useNavigate(), to = NAV.find((n) => n !== "line" && n.need.some(hasScope)) as { to: string } | undefined;
  useEffect(() => { nav({ to: to?.to || "/", replace: true } as never); }, [to?.to]); // eslint-disable-line react-hooks/exhaustive-deps
  return <PagePending />;
}
