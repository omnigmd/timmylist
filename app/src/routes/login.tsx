import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "../lib/auth";
import { PagePending } from "../components/Load";

// AREDL's /login finishes a sign-in and returns home. Ours signs in from the header, so this page just shows the loader
// and goes home ("Logged in successfully" shows from the sign-in itself).
export const Route = createFileRoute("/login")({ head: () => ({ meta: [{ title: "Login" }, { name: "description", content: "Login to the Timmylist through Discord" }] }), component: Login });

function Login() {
  const A = useAuth();
  const nav = useNavigate();
  useEffect(() => { if (A.ready) nav({ to: "/", replace: true }); }, [A.ready]);
  return <PagePending />;
}
