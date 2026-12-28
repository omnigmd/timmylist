import { ScrollArea } from "../components/ui/scroll";
import { useEffect, useRef } from "react";
import { Link, createFileRoute, useLocation } from "@tanstack/react-router";
import G from "../lib/guidelines.json";
import { ListTabs } from "../components/aredl";
import { keepList, useList } from "../lib/url";

// AREDL's guidelines page: contents on the left, each section in its own card on the right. Text: the Timmylist's own rules.
export const Route = createFileRoute("/guidelines")({ head: () => ({ meta: [{ title: "Guidelines" }, { name: "description", content: "Detailed guidelines for submitting completions to the Timmylist." }] }), component: Guidelines });

type Sec = [string, string, string];
const CARD = "bg-background-dark/80 backdrop-blur-md rounded-xl p-5 px-[5vw] mb-6 shadow-md border border-gray-800 w-full";
const LINK = "font-bold underline text-gray-400 hover:text-primary transition-colors duration-200";
// each kind of text has AREDL's own classes
const TEXT: Record<string, string> = {
  p: "leading-relaxed text-gray-300 py-2",
  ul: "list-disc space-y-2 text-left py-2 pl-6 marker:text-primary",
  h3: "font-semibold text-[1.3rem] py-3 text-center text-gray-300",
  code: "bg-stone-800/60 rounded-sm px-1 font-mono text-gray-400",
};
const dress = (html: string) => html.replace(/<(p|ul|h3|code)>/g, (_, t: string) => `<${t} class="${TEXT[t]}">`).replace(/<a /g, `<a class="${LINK}" `);
const card = (title: string, id: string, subs: Sec[]) =>
  `<h1 id="${id}" class="text-2xl font-bold py-4 text-center tracking-wide border-b border-gray-700">${title}</h1>` +
  subs.map(([k, head, html]) => (head ? `<h2 id="guideline-${k}" class="text-xl font-semibold py-5 text-center text-gray-200 tracking-wide">${head}</h2>` : "") + dress(html)).join("");
const Dot = () => <svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 24 24" fill="#ffffff79" stroke="#ffffff00" strokeWidth="2" className="lucide lucide-circle my-auto" aria-hidden="true"><circle cx="12" cy="12" r="10" /></svg>;

// AREDL's guidelines page: a contents list on the left; on the right one card per main heading, its sections inside it.
function Guidelines() {
  const [mode, setMode] = useList();
  const secs = (G as unknown as Record<string, Sec[]>)[mode];
  const main = secs.filter((x) => x[0] !== "changelog"), log = secs.find((x) => x[0] === "changelog");
  const cards: { id: string; title: string; subs: Sec[] }[] = [{ id: "home", title: "Timmylist Guidelines", subs: main }, ...(log ? [{ id: "guidelines-changelog", title: "Changelog", subs: [["changelog-body", "", log[2]] as Sec] }] : [])];
  // AREDL: the contents are links to #sections, and opening the page with one scrolls there
  const hash = useLocation({ select: (l) => l.hash }), first = useRef(true);
  useEffect(() => { if (first.current && hash) document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" }); first.current = false; }, [hash]);
  return (
    <div className="flex flex-col lg:flex-row gap-9 px-[6vw]">
      <div className="lg:w-3/12 lg:h-[calc(100vh-150px)] bg-background-dark/80 backdrop-blur-md rounded-xl shadow-lg border border-gray-800">
        <ScrollArea className="h-full px-4 py-5">
          <ListTabs className="mb-4" value={mode} onChange={setMode} />
          <div className="mb-6">
            {cards.flatMap((c) => [
              <div key={c.id} className="flex items-center gap-x-2 mb-3">
                <Link to="/guidelines" search={keepList} hash={c.id} className="font-bold underline text-white tracking-wide hover:text-primary transition-colors duration-200">{c.title}</Link>
              </div>,
              ...c.subs.filter((x) => x[1]).map(([id, title]) => (
                <div key={id} className="flex items-center gap-x-2 ml-5 mb-2">
                  <Dot />
                  <Link to="/guidelines" search={keepList} hash={"guideline-" + id} className={LINK}>{title}</Link>
                </div>
              )),
            ])}
          </div>
        </ScrollArea>
      </div>
      <div className="w-full lg:w-9/12 lg:h-[calc(100vh-150px)] rounded-md shadow-lg overflow-hidden">
        <ScrollArea className="h-full">
          {cards.map((c) => <div key={c.id} className={CARD} dangerouslySetInnerHTML={{ __html: card(c.title, c.id, c.subs) }} />)}
        </ScrollArea>
      </div>
    </div>
  );
}
