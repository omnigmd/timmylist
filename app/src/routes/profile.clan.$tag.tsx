import { createFileRoute, notFound } from "@tanstack/react-router";
import { get, type Level } from "../lib/api";
import { GroupProfile, type Group } from "../components/GroupProfile";

type Clan = Group & { tag: string | null; name: string | null; description: string | null; leader: string | null };

export const Route = createFileRoute("/profile/clan/$tag")({
  loader: async ({ params }) => {
    const [c, levels] = await Promise.all([get<Clan>("/clans/" + encodeURIComponent(params.tag)).catch(() => { throw notFound(); }), get<Level[]>("/levels").catch(() => [] as Level[])]);
    return { c, levels };
  },
  head: ({ loaderData }) => ({ meta: loaderData ? [{ title: (loaderData.c.name || loaderData.c.tag) + "'s Profile" }] : [] }),
  component: ClanPage,
  notFoundComponent: () => <section className="bg-background-dark rounded-2xl p-8 text-center"><h2 className="text-2xl mb-2">Clan not found</h2></section>,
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
