// The Timmylist profile card: the 1200x630 picture Discord shows under a profile link (same layout as AREDL's, in Timmylist blue).
// This file is bundled with esbuild into functions/_lib/card.js (see tools/og/build.sh), together with satori, resvg and the Poppins font.
import satori, { init as initSatori } from "satori/wasm";
import initYoga from "yoga-wasm-web";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import resvgWasm from "./resvg.wasm";
import yogaWasm from "./yoga.wasm";
import f4 from "@fontsource/poppins/files/poppins-latin-400-normal.woff";
import f5 from "@fontsource/poppins/files/poppins-latin-500-normal.woff";
import f6 from "@fontsource/poppins/files/poppins-latin-600-normal.woff";
import f7 from "@fontsource/poppins/files/poppins-latin-700-normal.woff";

let ready = null;
const fonts = () => [
  { name: "Poppins", data: f4, weight: 400, style: "normal" },
  { name: "Poppins", data: f5, weight: 500, style: "normal" },
  { name: "Poppins", data: f6, weight: 600, style: "normal" },
  { name: "Poppins", data: f7, weight: 700, style: "normal" },
];
export function init() { if (!ready) ready = Promise.all([initWasm(resvgWasm), initYoga(yogaWasm).then((y) => initSatori(y))]); return ready; }

const h = (type, style, children, extra) => ({ type, props: Object.assign({ style: Object.assign({ display: "flex" }, style), children }, extra || {}) });
const svgUri = (s) => "data:image/svg+xml;base64," + btoa(s);

const ICONS = {
  globe: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="#1b5fd1" stroke="#9fd0ff" stroke-width="3"/><g fill="none" stroke="#dcecff" stroke-width="2.4"><ellipse cx="24" cy="24" rx="9" ry="21"/><path d="M3 24h42M6.5 13h35M6.5 35h35"/></g></svg>'),
  levels: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M24 3l17 7v13c0 11-7 19-17 22C14 42 7 34 7 23V10z" fill="#1b5fd1" stroke="#9fd0ff" stroke-width="3" stroke-linejoin="round"/><path d="M16 24l6 6 11-12" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'),
  packs: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><g fill="#fff"><rect x="3" y="9" width="42" height="7" rx="3.5"/><rect x="3" y="20.5" width="42" height="7" rx="3.5"/><rect x="3" y="32" width="42" height="7" rx="3.5"/></g></svg>'),
  made: svgUri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><g fill="none" stroke="#dcecff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 40l19-19"/><path d="M24 13l8-7 10 10-7 8z" fill="#9fd0ff"/><path d="M40 40L21 21"/><path d="M12 8l6-3 7 7-3 6z" fill="#6aa6ff"/></g></svg>'),
};

function lines(txt, max) { txt = String(txt || ""); return txt.length > max ? txt.slice(0, max - 1) + "…" : txt; }

export async function renderProfile(m) {
  await init();
  const label = { fontSize: 18, fontWeight: 400, color: "#a9c4ea", letterSpacing: 0.3, textTransform: "uppercase" };
  const val = { fontSize: 32, fontWeight: 700, color: "#ffffff", lineHeight: 1.1 };
  const stat = (icon, lab, v) => h("div", { height: 64, alignItems: "center" }, [
    h("img", { width: 46, height: 46, marginRight: 18 }, null, { src: ICONS[icon], width: 46, height: 46 }),
    h("div", { flexDirection: "column" }, [h("div", label, lab), h("div", val, v)]),
  ]);
  const title = (m.tag ? "[" + m.tag + "] " : "") + m.name;
  const nameSize = title.length > 22 ? 40 : title.length > 16 ? 52 : 64;
  const banners = (m.hardest || []).slice(0, 4).map((b, i) => h("div", {
    position: "relative", width: 500, height: 64, marginTop: i ? 8 : 0, borderRadius: 16, overflow: "hidden", alignItems: "center",
    backgroundColor: "#16336b", backgroundImage: b.img ? "url(" + b.img + ")" : "linear-gradient(135deg,#1b4fb0,#0b1d44)", backgroundSize: "100% 100%",
  }, [
    h("div", { position: "absolute", left: 0, top: 0, width: 500, height: 64, backgroundImage: "linear-gradient(90deg,rgba(6,16,40,.55),rgba(6,16,40,0))" }, ""),
    h("div", { position: "relative", marginLeft: 16, fontSize: 27, fontWeight: 700, color: "#fff", textShadow: "0 2px 6px rgba(0,0,0,.85)" }, lines("#" + b.rank + " - " + b.name, 30)),
  ]));
  const avatar = h("div", { width: 216, height: 216, borderRadius: 108, overflow: "hidden", backgroundColor: "#0e2250", border: "3px solid #1b4fb0", alignItems: "center", justifyContent: "center" },
    m.avatar ? h("img", {}, null, { src: m.avatar, width: 216, height: 216, style: { width: 216, height: 216, objectFit: "cover" } })
      : h("div", { fontSize: 110, fontWeight: 700, color: "#9fd0ff" }, (m.name || "?").charAt(0).toUpperCase()));
  const tree = h("div", { width: 1200, height: 630, position: "relative", flexDirection: "column", color: "#fff", fontFamily: "Poppins",
    backgroundColor: "#07122a", backgroundImage: "linear-gradient(160deg,#0f2a5e 0%,#08183a 45%,#050d20 100%)", borderRadius: 36, overflow: "hidden" }, [
    m.bg ? h("div", { position: "absolute", left: 0, top: 0, width: 1200, height: 630, backgroundImage: "url(" + m.bg + ")", backgroundSize: "100% 100%", opacity: 0.16 }, "") : "",
    h("div", { position: "absolute", left: 278, top: 18 }, avatar),
    h("div", { position: "absolute", left: 513, top: 44, flexDirection: "column", width: 640 }, [
      h("div", { fontSize: nameSize, fontWeight: 500, lineHeight: 1.15, height: 76, alignItems: "center" }, lines(title, 30)),
      h("div", { height: 44, alignItems: "center", marginTop: 4 }, [
        m.flag ? h("div", { width: 44, height: 29, marginRight: 16 }, h("img", {}, null, { src: m.flag, width: 44, height: 29, style: { width: 44, height: 29, borderRadius: 3 } })) : "",
        h("div", { fontSize: 25, fontWeight: 400, color: "#e6f0ff" }, lines(m.country + (m.crank ? " (#" + m.crank + ")" : ""), 40)),
      ]),
      h("div", { fontSize: 18, fontWeight: 400, color: "#a9c4ea", marginTop: 2 }, lines(m.desc || "This user hasn't provided a description yet.", 60)),
    ]),
    h("div", { position: "absolute", left: 215, top: 272, flexDirection: "column" }, [
      stat("globe", "Global Rank", m.rank ? "#" + m.rank : "N/A"),
      stat("levels", "Completed Levels", m.done == null ? "N/A" : String(m.done)),
      stat("packs", "Completed Packs", m.packs == null ? "N/A" : String(m.packs)),
      stat("made", "Created Levels", m.made ? String(m.made) : "N/A"),
    ]),
    h("div", { position: "absolute", left: 485, top: 246, width: 500, flexDirection: "column" }, [
      h("div", { fontSize: 19, fontWeight: 400, color: "#a9c4ea", letterSpacing: 0.4, textTransform: "uppercase", height: 24, alignItems: "center" }, "Hardest completions"),
      h("div", { width: 500, height: 2, backgroundColor: "#4d79c4", marginTop: 4, marginBottom: 6 }, ""),
      ...banners,
    ]),
  ].filter(Boolean));
  // the stat rows sit 64px apart exactly like AREDL's card
  const svg = await satori(tree, { width: 1200, height: 630, fonts: fonts() });
  const png = new Resvg(svg, { fitTo: { mode: "width", value: 1200 }, background: "rgba(0,0,0,0)" }).render().asPng();
  return png;
}
