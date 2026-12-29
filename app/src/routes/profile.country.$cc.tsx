import { Link, createFileRoute } from "@tanstack/react-router";
import { Button } from "../components/ui/button";
import { SquareArrowRight } from "lucide-react";
import { get, orNotFound, type Level } from "../lib/api";
import { NotFoundInline } from "../components/NotFound";
import { GroupProfile, type Group } from "../components/GroupProfile";
import { meta } from "../lib/meta";

type Country = Group & { country: string; country_name: string; rank: number; players: number };

export const Route = createFileRoute("/profile/country/$cc")({
  loader: async ({ params }) => {
    const one = "/countries/" + encodeURIComponent(params.cc.toLowerCase());
    const [c, platformer, levels] = await Promise.all([get<Country>(one).catch(orNotFound), get<Country>(one + "?list=platformer").catch(orNotFound), get<Level[]>("/levels").catch(() => [] as Level[])]);
    return { c, platformer, levels };
  },
  head: ({ loaderData }) => ({ meta: meta({ title: (loaderData?.c.country_name || "Unknown Country") + "'s Profile" }) }),
  component: CountryPage,
  notFoundComponent: () => <NotFoundInline text="Country not found" />,
});

function CountryPage() {
  const { c, platformer, levels } = Route.useLoaderData();
  return (
    <GroupProfile
      head={<img className="object-contain min-h-60 max-h-60 min-w-60 max-w-60" src={"/assets/flags/" + c.country + ".svg"} alt={c.country.toUpperCase()} />}
      title={c.country_name}
      groupName={c.country_name}
      kind="country"
      classic={c}
      platformer={platformer}
      levels={levels}
      foot={
        <div className="text-center mt-4">
          <Button asChild variant="outline" className="m-4"><Link to="/leaderboard" search={((o: { list?: string }) => ({ ...(o.list === "platformer" ? { list: "platformer" } : {}), country: c.country })) as never}><SquareArrowRight size={20} className="mr-2" />Country members leaderboard</Link></Button>
        </div>
      }
    />
  );
}
