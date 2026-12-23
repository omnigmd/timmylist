import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Circle } from "lucide-react";
import G from "../lib/guidelines.json";
import { Tabs } from "../components/aredl";

// AREDL's guidelines page: contents on the left, each section in its own card on the right. Text: the Timmylist's own rules.
export const Route = createFileRoute("/guidelines")({ head: () => ({ meta: [{ title: "Guidelines" }] }), component: Guidelines });

type Sec = [string, string, string];
const CARD = "bg-background-dark/80 backdrop-blur-md rounded-xl p-5 px-[5vw] mb-6 shadow-md border border-gray-800 w-full";
const BODY = "[&_p]:leading-relaxed [&_p]:text-gray-300 [&_p]:py-2 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:text-left [&_ul]:py-2 [&_ul]:pl-6 [&_li]:marker:text-primary [&_a]:text-primary [&_a]:underline";

function Guidelines() {
  const [mode, setMode] = useState<"classic" | "platformer">("classic");
  const secs = (G as unknown as Record<string, Sec[]>)[mode];
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <div className="flex flex-col lg:flex-row gap-9 px-[6vw]">
      <div className="lg:w-3/12 lg:h-[calc(100vh-150px)] bg-background-dark/80 backdrop-blur-md rounded-xl shadow-lg border border-gray-800">
        <div className="scroll-area h-full px-4 py-5">
          <div className="mb-4"><Tabs size="text-[clamp(0.875rem,0.499rem+0.94vw,1.25rem)]" tabs={[{ value: "classic", label: "Classic" }, { value: "platformer", label: "Platformer" }]} value={mode} onChange={setMode} /></div>
          <div className="mb-6">
            <div className="flex items-center gap-x-2 mb-3">
              <button type="button" onClick={() => go("home")} className="font-bold underline text-white tracking-wide hover:text-primary transition-colors duration-200">Timmylist Guidelines</button>
            </div>
            {secs.map(([id, title]) => (
              <div key={id} className="flex items-center gap-x-2 ml-5 mb-2">
                <Circle className="my-auto w-4 h-4 text-gray-400" />
                <button type="button" onClick={() => go("gl-" + id)} className="font-bold underline text-gray-400 hover:text-primary transition-colors duration-200 text-left">{title}</button>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="w-full lg:w-9/12 lg:h-[calc(100vh-150px)] rounded-md shadow-lg overflow-hidden">
        <div className="scroll-area h-full px-3">
          {secs.map(([id, title, html], i) => (
            <div key={id} className={CARD}>
              <h1 className="text-2xl font-bold py-4 text-center tracking-wide border-b border-gray-700 text-white" id={i === 0 ? "home" : "gl-" + id}>{i === 0 ? "Timmylist Guidelines" : title}</h1>
              {i === 0 && <span id={"gl-" + id} />}
              <div className={BODY} dangerouslySetInnerHTML={{ __html: html }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
