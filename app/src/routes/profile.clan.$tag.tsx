import { useEffect, useState } from "react";
import { Settings, SquareArrowRight } from "lucide-react";
import { useAuth } from "../lib/auth";
import { BTN_OUTLINE } from "../components/SettingsDialog";
import { NotFound } from "../components/NotFound";
import { Link, createFileRoute } from "@tanstack/react-router";
import { get, orNotFound, type Level } from "../lib/api";
import { GroupProfile, type Group } from "../components/GroupProfile";
import { meta } from "../lib/meta";

type Clan = Group & { tag: string | null; name: string | null; description: string | null; leader: string | null };

export const Route = createFileRoute("/profile/clan/$tag")({
  loader: async ({ params }) => {
    const one = "/clans/" + encodeURIComponent(params.tag);
    const [c, platformer, levels] = await Promise.all([get<Clan>(one).catch(orNotFound), get<Clan>(one + "?list=platformer").catch(orNotFound), get<Level[]>("/levels").catch(() => [] as Level[])]);
    return { c, platformer, levels };
  },
  head: ({ loaderData }) => ({ meta: meta({ title: loaderData ? "[" + (loaderData.c.tag || "") + "] " + (loaderData.c.name || "Unknown Clan") + " Clan's Profile" : "[] Unknown Clan Clan's Profile", description: loaderData?.c.description || "This clan hasn't provided a description yet." }) }),
  component: ClanPage,
  notFoundComponent: () => <NotFound text="Clan not found." />,
});

function ClanPage() {
  const { c, platformer, levels } = Route.useLoaderData();
  // AREDL: your own clan's page has a "Clan Settings" button
  const A = useAuth();
  const [mine, setMine] = useState(false);
  useEffect(() => { setMine(false); if (A.user && A.profile) A.call<{ clan?: { tag?: string } | null }>("clanLead", { op: "mine" }).then((j) => setMine(!!j.clan?.tag && j.clan.tag === c.tag), () => {}); }, [A.user, A.profile?.username, c.tag]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <GroupProfile
      head={null}
      // AREDL: "[TAG] Name" (the name only when it differs from the tag), then the description or its fallback
      title={"[" + (c.tag || c.name || "") + "]" + (c.name && c.name !== c.tag ? " " + c.name : "")}
      sub={<p className="text-center text-secondary-light">{c.description || "This clan hasn't provided a description yet"}</p>}
      kind="clan"
      groupName={c.name || c.tag || ""}
      classic={c}
      platformer={platformer}
      levels={levels}
      foot={
        <div className="flex flex-col items-center text-center mt-4">
          {mine && <Link to="/clan" className={BTN_OUTLINE + " m-2"}><Settings size={20} className="mr-2" />Clan Settings</Link>}
          <Link to="/leaderboard" search={((o: { list?: string }) => ({ ...(o.list === "platformer" ? { list: "platformer" } : {}), clan: c.tag || undefined })) as never} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg border border-input bg-background hover:bg-accent hover:text-primary-foreground h-10 px-4 py-2 m-2">
            <SquareArrowRight size={20} className="mr-2" />Clan members leaderboard
          </Link>
        </div>
      }
    />
  );
}
