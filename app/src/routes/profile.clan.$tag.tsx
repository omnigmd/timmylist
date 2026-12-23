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
      head={<div className="min-h-40 flex items-center justify-center"><span className="text-[clamp(3rem,7.5vw,6rem)] leading-none font-bold text-primary">[{c.tag}]</span></div>}
      title={c.name || c.tag || "Clan"}
      sub={<p className="text-center text-secondary-light mt-1 mb-3">{c.description || "This clan hasn't provided a description yet."}</p>}
      group={c}
      levels={levels}
    />
  );
}
