import { ScrollView } from "../components/ui/scroll";
import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import G from "../lib/guidelines.json";
import { Tabs } from "../components/aredl";
import { useList } from "../lib/url";

// AREDL's guidelines page: contents on the left, each section in its own card on the right. Text: the Timmylist's own rules.
export const Route = createFileRoute("/guidelines")({ head: () => ({ meta: [{ title: "Guidelines" }, { name: "description", content: "Detailed guidelines for submitting completions to the Timmylist." }] }), component: Guidelines });

type Sec = [string, string, string];
const CARD = "bg-background-dark/80 backdrop-blur-md rounded-xl p-5 px-[5vw] mb-6 shadow-md border border-gray-800 w-full";
const LINK = "font-bold underline text-gray-400 hover:text-primary transition-colors duration-200 active";
const LINK_ON = "font-bold underline text-white tracking-wide hover:text-primary transition-colors duration-200 active";
const BODY = "[&_p]:leading-relaxed [&_p]:text-gray-300 [&_p]:py-2 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:text-left [&_ul]:py-2 [&_ul]:pl-6 [&_ul]:marker:text-primary [&_a]:font-bold [&_a]:underline [&_a]:text-gray-400 [&_a]:hover:text-primary [&_a]:transition-colors [&_a]:duration-200";
const Dot = () => <svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 24 24" fill="#ffffff79" stroke="#ffffff00" strokeWidth="2" className="lucide lucide-circle my-auto" aria-hidden="true"><circle cx="12" cy="12" r="10" /></svg>;

// AREDL's guidelines page: a contents list on the left; on the right one card per main heading, its sections inside it.
function Guidelines() {
  const [mode, setMode] = useList();
  const secs = (G as unknown as Record<string, Sec[]>)[mode];
  const main = secs.filter((x) => x[0] !== "changelog"), log = secs.find((x) => x[0] === "changelog");
  const cards: { id: string; title: string; subs: Sec[] }[] = [{ id: "home", title: "Timmylist Guidelines", subs: main }, ...(log ? [{ id: "guidelines-changelog", title: "Changelog", subs: [["changelog-body", "", log[2]] as Sec] }] : [])];
  // AREDL: the nav link of the section you're reading turns white
  const view = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState("");
  useEffect(() => {
    const v = view.current; if (!v) return;
    const spy = () => {
      const top = v.getBoundingClientRect().top + 8; // only once a section heading reaches the top
      let id = "";
      for (const h of v.querySelectorAll<HTMLElement>("h2[id^='guideline-']")) { if (h.getBoundingClientRect().top <= top) id = h.id; else break; }
      setCur(id);
    };
    spy(); v.addEventListener("scroll", spy, { passive: true });
    return () => v.removeEventListener("scroll", spy);
  }, [mode]);
  const go = (id: string) => (e: React.MouseEvent) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  return (
    <div className="flex flex-col lg:flex-row gap-9 px-[6vw]">
      <div className="lg:w-3/12 lg:h-[calc(100vh-150px)] bg-background-dark/80 backdrop-blur-md rounded-xl shadow-lg border border-gray-800">
        <ScrollView root="relative flex flex-col overflow-hidden h-full min-h-0 px-4 py-5">
          <div className="px-3">
            <div className="mb-4"><Tabs size="sm" tabs={[{ value: "classic", label: "Classic" }, { value: "platformer", label: "Platformer" }]} value={mode} onChange={setMode} /></div>
            <div className="mb-6">
              {cards.map((c) => (
                <div key={c.id}>
                  <div className="flex items-center gap-x-2 mb-3">
                    <a href={"#" + c.id} onClick={go(c.id)} className="font-bold underline text-white tracking-wide hover:text-primary transition-colors duration-200 active">{c.title}</a>
                  </div>
                  {c.subs.filter((x) => x[1]).map(([id, title]) => (
                    <div key={id} className="flex items-center gap-x-2 ml-5 mb-2">
                      <Dot />
                      <a href={"#guideline-" + id} onClick={go("guideline-" + id)} className={cur === "guideline-" + id ? LINK_ON : LINK}>{title}</a>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </ScrollView>
      </div>
      <div className="w-full lg:w-9/12 lg:h-[calc(100vh-150px)] rounded-md shadow-lg overflow-hidden">
        <ScrollView viewRef={view} root="relative flex flex-col overflow-hidden h-full min-h-0">
          {cards.map((c) => (
            <div key={c.id} className={CARD}>
              <h1 id={c.id} className="text-2xl font-bold py-4 text-center tracking-wide border-b border-gray-700">{c.title}</h1>
              {c.subs.map(([id, title, html]) => (
                <div key={id}>
                  {title && <h2 id={"guideline-" + id} className="text-xl font-semibold py-5 text-center text-gray-200 tracking-wide">{title}</h2>}
                  <div className={BODY} dangerouslySetInnerHTML={{ __html: html }} />
                </div>
              ))}
            </div>
          ))}
        </ScrollView>
      </div>
    </div>
  );
}
