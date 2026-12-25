import { createFileRoute } from "@tanstack/react-router";

// AREDL's /profile page shows nothing on its own (profiles live at /profile/user/..., /profile/clan/..., /profile/country/...)
export const Route = createFileRoute("/profile/")({ component: () => null });
