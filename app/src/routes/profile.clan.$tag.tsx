import { useEffect, useState } from "react";
import { Button } from "../components/ui/button";
import { Settings, SquareArrowRight } from "lucide-react";
import { useAuth } from "../lib/auth";
import { NotFound } from "../components/NotFound";
import { Link, createFileRoute } from "@tanstack/react-router";
import { get, orNotFound, type Level } from "../lib/api";
import { GroupProfile, type Group } from "../components/GroupProfile";
import { meta } from "../lib/meta";
import { usePageScope } from "../lib/staffMode";
import { AddMemberTool } from "../lib/onPage";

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
  const A = useAuth(), edit = usePageScope()("clan_modify") && c.tag ? c.tag : undefined;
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
      editTag={edit}
      foot={
        <div className="flex flex-col items-center text-center mt-4">
          {edit && <AddMemberTool key={edit} tag={edit} />}
          {mine && <Button asChild variant="outline" className="m-2"><Link to="/clan"><Settings size={20} className="mr-2" /> Clan Settings</Link></Button>}
          <Button asChild variant="outline" className="m-2"><Link to="/leaderboard" search={((o: { list?: string }) => ({ ...(o.list === "platformer" ? { list: "platformer" } : {}), clan: c.tag || undefined })) as never} preload="intent" preloadDelay={200}><SquareArrowRight size={20} className="mr-2" />Clan members leaderboard</Link></Button>
        </div>
      }
    />
  );
}
