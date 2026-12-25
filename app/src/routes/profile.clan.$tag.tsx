import { NotFound } from "../components/NotFound";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { get, type Level } from "../lib/api";
import { GroupProfile, type Group } from "../components/GroupProfile";

type Clan = Group & { tag: string | null; name: string | null; description: string | null; leader: string | null };

export const Route = createFileRoute("/profile/clan/$tag")({
  loader: async ({ params }) => {
    const [c, levels] = await Promise.all([get<Clan>("/clans/" + encodeURIComponent(params.tag)).catch(() => { throw notFound(); }), get<Level[]>("/levels").catch(() => [] as Level[])]);
    return { c, levels };
  },
  head: ({ loaderData }) => ({ meta: [{ title: loaderData ? (loaderData.c.name || loaderData.c.tag) + "'s Profile" : "[] Unknown Clan Clan's Profile" }] }),
  component: ClanPage,
  notFoundComponent: () => <NotFound text="Clan not found." />,
});

function ClanPage() {
  const { c, levels } = Route.useLoaderData();
  return (
    <GroupProfile
      head={null}
      title={"[ " + (c.tag || c.name || "Clan") + " ]"}
      sub={<p className="text-center text-secondary-light">{c.name || c.tag}</p>}
      kind="clan"
      leader={c.leader}
      group={c}
      levels={levels}
    />
  );
}
