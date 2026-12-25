import { SquareArrowRight } from "lucide-react";
import { NotFound } from "../components/NotFound";
import { Link, createFileRoute, notFound } from "@tanstack/react-router";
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
      // AREDL: "[TAG] Name" (the name only when it differs from the tag), then the description or its fallback
      title={"[" + (c.tag || c.name || "") + "]" + (c.name && c.name !== c.tag ? " " + c.name : "")}
      sub={<p className="text-center text-secondary-light">{c.description || "This clan hasn't provided a description yet"}</p>}
      kind="clan"
      leader={c.leader}
      group={c}
      levels={levels}
      foot={
        <div className="text-center mt-4">
          <Link to="/leaderboard" search={{ clan: c.tag || undefined } as never} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg border border-input bg-background hover:bg-accent hover:text-primary-foreground h-10 px-4 py-2 m-2">
            <SquareArrowRight size={20} className="mr-2" />Clan members leaderboard
          </Link>
        </div>
      }
    />
  );
}
