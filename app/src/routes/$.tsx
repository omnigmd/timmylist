import { createFileRoute } from "@tanstack/react-router";
import { NotFound } from "../components/NotFound";

// any address the site doesn't have
export const Route = createFileRoute("/$")({ component: () => <NotFound /> });
