import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Link, createFileRoute, useLocation } from "@tanstack/react-router";
import Markdown from "react-markdown";
import { Circle } from "lucide-react";
import { ScrollArea } from "../components/ui/scroll";
import { ListTabs } from "../components/aredl";
import { guidelineFiles, keepList, useList, type Mode } from "../lib/url";
import { meta } from "../lib/meta";

// AREDL's guidelines page: the contents on the left, one card per part on the right. The texts are the Timmylist's own rules
// (guidelines/<List>/*.md, packed into /guideline_files by scripts/guidelines.mjs).
export const Route = createFileRoute("/guidelines")({
  staleTime: 0,
  loaderDeps: ({ search }) => ({ list: ((search as { list?: string }).list === "platformer" ? "platformer" : "classic") as Mode }),
  loader: async ({ deps: { list } }): Promise<string[]> => {
    const res = await fetch(guidelineFiles(list) + "data.json");
    if (!res.ok) throw new Error("Failed to fetch markdown files: " + res.statusText);
    return await res.json();
  },
  head: () => ({ meta: meta({ title: "Guidelines", description: "Detailed guidelines for submitting completions to the Timmylist." }) }),
  component: Guidelines,
});

// "Clicks {:clicks}": the heading and the name it is linked by
const heading = (t: string): [string, string | undefined] => [t.split("{")[0].trim(), t.split("{")[1]?.split("}")[0]?.split(":")[1]];

function Guidelines() {
  const cards = Route.useLoaderData();
  const [mode, setMode] = useList();
  const scrolled = useRef(false);
  const hash = useLocation({ select: (l) => l.hash });
  // opening the page with a #part scrolls to it
  useLayoutEffect(() => {
    if (scrolled.current || !cards.length || !hash) return;
    const el = document.getElementById(hash);
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); scrolled.current = true; }
  }, [cards, hash]);
  return (
    <div className="flex flex-col lg:flex-row gap-9 px-[6vw]">
      <div className="lg:w-3/12 lg:h-[calc(100vh-150px)] bg-background-dark/80 backdrop-blur-md rounded-xl shadow-lg border border-gray-800">
        <ScrollArea className="h-full px-4 py-5">
          <ListTabs className="mb-4" value={mode} onChange={setMode} />
          <div className="mb-6">{cards.join("").match(/^(#+) (.+)$/gm)?.map((h) => <Contents key={h} heading={h} />)}</div>
        </ScrollArea>
      </div>
      <div className="w-full lg:w-9/12 lg:h-[calc(100vh-150px)] rounded-md shadow-lg overflow-hidden">
        <ScrollArea className="h-full">
          {cards.map((c) => (
            <div key={c} className="bg-background-dark/80 backdrop-blur-md rounded-xl p-5 px-[5vw] mb-6 shadow-md border border-gray-800 w-full">
              <Markdown components={{ a: A, ul: Ul, h1: H1, h2: H2, h3: H3, p: P, code: Code }}>{c}</Markdown>
            </div>
          ))}
        </ScrollArea>
      </div>
    </div>
  );
}

function Contents({ heading: h }: { heading: string }) {
  const level = h.match(/^#+/)![0].length, [text, id] = heading(h);
  if (level === 1) return (
    <div className="flex items-center gap-x-2 mb-3">
      <Link to="/guidelines" search={keepList} hash={id} className="font-bold underline text-white tracking-wide hover:text-primary transition-colors duration-200">{text.replace(/^#+ /, "")}</Link>
    </div>
  );
  if (level === 2) return (
    <div className="flex items-center gap-x-2 ml-5 mb-2">
      <Circle fill="#ffffff79" stroke="#ffffff00" height={8} width={8} className="my-auto" />
      <Link to="/guidelines" search={keepList} hash={id} className="font-bold underline text-gray-400 hover:text-primary transition-colors duration-200">{text.replace(/^#+ /, "")}</Link>
    </div>
  );
  return null;
}

type Kids = { children?: ReactNode };
function A({ href = "#", children }: Kids & { href?: string }) {
  const own = href.startsWith("#");
  return <Link to={own ? "/guidelines" : href} search={keepList} hash={own ? href.slice(1) : undefined} target={own ? undefined : "_blank"} rel="noreferrer" className="font-bold underline text-gray-400 hover:text-primary transition-colors duration-200">{children}</Link>;
}
function H1({ children }: Kids) {
  const t = children?.toString();
  if (!t) return null;
  const [text, id] = heading(t);
  return <h1 id={id} className="text-2xl font-bold py-4 text-center tracking-wide border-b border-gray-700">{text}</h1>;
}
function H2({ children }: Kids) {
  const t = children?.toString();
  if (!t) return null;
  const [text, id] = heading(t);
  return <h2 id={id} className="text-xl font-semibold py-5 text-center text-gray-200 tracking-wide">{text}</h2>;
}
function H3({ children }: Kids) { return <h3 className="font-semibold text-[1.3rem] py-3 text-center text-gray-300">{children}</h3>; }
function P({ children }: Kids) { return <p className="leading-relaxed text-gray-300 py-2">{children}</p>; }
function Ul({ children }: Kids) { return <ul className="list-disc space-y-2 text-left py-2 pl-6 marker:text-primary">{children}</ul>; }
function Code({ children }: Kids) { return <code className="bg-stone-800/60 rounded-sm px-1 font-mono text-gray-400">{children}</code>; }
