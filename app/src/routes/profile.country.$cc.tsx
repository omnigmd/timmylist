import { createFileRoute, notFound } from "@tanstack/react-router";
import { get, type Level } from "../lib/api";
import { GroupProfile, type Group } from "../components/GroupProfile";

type Country = Group & { country: string; country_name: string; rank: number; players: number };

export const Route = createFileRoute("/profile/country/$cc")({
  loader: async ({ params }) => {
    const [c, levels] = await Promise.all([get<Country>("/countries/" + encodeURIComponent(params.cc.toLowerCase())).catch(() => { throw notFound(); }), get<Level[]>("/levels").catch(() => [] as Level[])]);
    return { c, levels };
  },
  head: ({ loaderData }) => ({ meta: loaderData ? [{ title: loaderData.c.country_name + "'s Profile" }] : [] }),
  component: CountryPage,
  notFoundComponent: () => <section className="bg-background-dark rounded-2xl p-8 text-center"><h2 className="text-2xl mb-2">No players from this country yet</h2></section>,
});

function CountryPage() {
  const { c, levels } = Route.useLoaderData();
  return (
    <GroupProfile
      head={<img className="object-contain min-h-60 max-h-60 min-w-60 max-w-60" src={"/assets/flags/" + c.country + ".svg"} alt={c.country_name} />}
      title={c.country_name}
      sub={<p className="text-secondary-light mb-2">Rank #{c.rank} on the country leaderboard</p>}
      group={c}
      levels={levels}
    />
  );
}
