import { Outlet, createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/staff/stats")({ component: Outlet });
