import { Link, createFileRoute } from "@tanstack/react-router";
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
      head={<img className="object-contain min-h-60 max-h-60 min-w-60 max-w-60" src={"/assets/flags/" + c.country + ".svg"} alt={c.country_name} />}
      title={c.country_name}
      kind="country"
      classic={c}
      platformer={platformer}
      levels={levels}
      foot={
        <div className="text-center mt-4">
          <Link to="/leaderboard" search={((o: { list?: string }) => ({ ...(o.list === "platformer" ? { list: "platformer" } : {}), country: c.country })) as never} className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-all focus:outline-none focus:ring-2 focus:ring-secondary disabled:pointer-events-none disabled:opacity-50 hover:scale-105 hover:shadow-lg border border-input bg-background hover:bg-accent hover:text-primary-foreground h-10 px-4 py-2 m-4">
            <SquareArrowRight size={20} className="mr-2" />Country members leaderboard
          </Link>
        </div>
      }
    />
  );
}
