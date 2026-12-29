// AREDL's achievements ("badges") for the Timmylist: AREDL's names, tiers and rules, worked out from the list's records.
// Ported from the classic site's badge code (v299), so both sites give the same badges.
// Art: /a/bdg/ g<row>_<tier> (global), t<tag>_<tier> (tags), s<n> (single) - AREDL's badge art, used with permission.
const low = (s) => String(s == null ? "" : s).trim().toLowerCase();
const p2 = (n) => ("0" + n).slice(-2);
var VERSION = ["2.2", "2.0", "1.9", "1.9ps"], LENGTH = ["tiny", "short", "medium", "long", "xl", "xxl", "xxl+"];
var SINGLE=[
    {k:'tagged',n:'Tagged Out',d:'Complete at least one level for every classic tag (excluding version and length tags).',ic:'tag',c:['#ff7a45','#a8320d']},
    {k:'alpha',n:'Alphabetical',d:'Complete at least one level starting with every letter of the alphabet.',ic:'az',c:['#3fd6c6','#0d6b73']},
    {k:'firstvic',n:'First Victor',d:'Be the first player to complete a level on the Timmylist.',ic:'trophy',c:['#ffd25a','#a86a00']},
    {k:'creator',n:'Creator',d:'Be credited as a creator or a publisher of a level on the Timmylist.',ic:'hammer',c:['#8fa0b5','#3a4656']},
    {k:'verifier',n:'Verifier',d:'Be credited as the verifier of a level on the Timmylist.',ic:'check',c:['#5ee36a','#137a2a']},
    {k:'equil',n:'Equilibrium',d:'Complete one level of each NLW tier.',ic:'scale',c:['#ffb347','#9a4f00']},
    {k:'fanfav',n:'Fan Favorite',d:'Complete 3 levels with an EDEL rating of 90 or higher.',ic:'heart',c:['#ff6f91','#a3183f']},
    {k:'never',n:'Never Again',d:'Complete 3 levels with an EDEL rating of 40 or lower.',ic:'down',c:['#ff5252','#7d0a0a']},
    {k:'ambi',n:'Ambidextrous',d:'Complete a two-player level on both the solo and 2P versions.',ic:'pad',c:['#4fc3ff','#0b5d91']},
    {k:'wr',n:'World Record',d:'Get the fastest time on a platformer level.',ic:'timer',c:['#5d9bff','#1a3f9e']}
  ];
  function tiersOf(names,nums){ return names.map(function(n,i){ return [n,nums[i]]; }); }
var PACKTIER=['iron','silver','cobalt','sapphire','pearl','diamond'], PACKTN={iron:'Iron',silver:'Gold',cobalt:'Ruby',sapphire:'Sapphire',pearl:'Pearl',diamond:'Diamond'};
var GLOBAL=[
    {k:'top',row:0,kind:'top',t:tiersOf(['Pride and Joy','Prove Yourself','Keep Going','Moving Forward','A New Beginning','Closing In','This Is Your Destiny',"Don't Look Down",'Reach For The Summit','Mission Accomplished'],[1000,750,500,250,150,100,75,50,25,10]),d:function(v){ return 'Complete a top '+v+' classic level.'; }},
    {k:'ptop',row:1,kind:'ptop',t:tiersOf(['Jet Lagged','IWillBeTheOne','Into The Abyss','Free Solo','In The Dead Of Night','Convoluted','The Final Checkpoint'],[150,125,100,75,50,25,10]),d:function(v){ return 'Complete a top '+v+' platformer level.'; }},
    {k:'count',row:2,kind:'count',t:tiersOf(['Extreme Beginner','Extreme Amateur','Extreme Novice','Extreme Grinder','Extreme Savant','Extreme Pro','Extreme Veteran','Extreme Master','Extreme Legend'],[5,10,25,50,75,100,150,200,250]),d:function(v){ return 'Complete '+v+' levels on the classic or platformer list.'; }},
    {k:'rank',row:3,kind:'rank',t:tiersOf(['Getting Started','Climbing The Ladder','Rising Through The Ranks','Making It','Podium Finish','Big Shot','At The Top'],[2000,1000,500,250,100,50,20]),d:function(v){ return 'Be ranked #'+v+' or higher on the classic user leaderboard.'; }},
    {k:'packs',row:4,kind:'packs',t:tiersOf(['Amazon Delivery','Package Handler','Warehouse Manager','Packgod'],[3,5,10,15]),d:function(v){ return 'Complete '+v+' packs.'; }},
    {k:'ptier',row:5,kind:'ptier',t:tiersOf(['Iron Golem','The Gold Standard','Hidden Gem','Blue Velvet','Treasure Of The Sea','Formed Under Pressure'],[0,1,2,3,4,5]),d:function(v){ return 'Complete a pack in the '+PACKTN[PACKTIER[v]]+' tier'+(v<5?' or higher':'')+'.'; }},
    {k:'weekly',row:6,kind:'bweekly',t:tiersOf(['Punching In','Part-Time','Keeping Busy','Routine Check','See You Next Week'],[3,7,12,18,25]),d:function(v){ return 'Complete '+v+' weekly levels.'; }},
    {k:'monthly',row:7,kind:'bmonthly',t:tiersOf(['Mission: Possible','Signed On','Well Established','Committed','Mission: Impossible'],[1,2,4,6,8]),d:function(v){ return v===1?'Complete a monthly level.':'Complete '+v+' monthly levels.'; }},
    {k:'bounty',row:8,kind:'bbounty',t:tiersOf(['First Contracts','Getting Paid','Tracker','Bounty Hunter','Most Wanted'],[5,10,15,20,25]),d:function(v){ return 'Complete '+v+' bounties.'; }},
    {k:'event',row:9,kind:'bevent',t:tiersOf(['All Yours','Partygoer','Headliner'],[1,3,5]),d:function(v){ return v===1?'Complete an event level.':'Complete '+v+' event levels.'; }},
    {k:'fan',row:10,kind:'fan',t:tiersOf(['Casual Fan','#1 Fan'],[4,8]),d:function(v){ return 'Complete '+v+' levels by the same publisher.'; }}
  ];
  /* tag, the names AREDL gives each tier, the levels each tier needs, colours */
var TAGROWS=[
    ['2.2',['2.2'],'Newgen,Checked Steam,Born Yesterday,Starter Pack,Late To The Party','5,10,25,35,50','#4fb8ff,#0f4f9e'],
    ['2.0',['2.0'],'Retro,On Second Thought,Simpler Times,Blockbuster,Industrial Revolution','5,10,15,20,30','#7ec8ff,#2b5f8f'],
    ['1.9" or "1.9PS',['1.9','1.9ps'],'Old School,Throwback,Antique,Classical,The Golden Era','5,10,15,20,30','#2f7dff,#0b2f80'],
    ['Medium',['medium'],'Short And Sweet,Snack Sized,Speedrunner,Attention Deficit,No Patience','5,10,15,20,30','#c7cfd9,#6b7684'],
    ['XL',['xl'],'Walk In The Park,Evening Stroll,Casual Job,Steady Runner,Marathon Medalist','5,10,25,35,50','#e0a77a,#7a4423'],
    ['XXL',['xxl'],'Road Trip,The Long Haul,No End In Sight,An Endless Journey,One Eternity Later','5,10,25,35,50','#b9a48c,#5b4a39'],
    ['XXL+',['xxl+'],'Marathon,Insomniac,Non-Stop,24/7,Full Time Job','3,5,10,15,20','#8b8f96,#2e3137'],
    ['NONG',['nong'],'Remix,Playlist,Stereo Mix,Boombox,DJ','5,10,15,20,25','#ffae3d,#b04a00'],
    ['2P',['2p'],'Teamwork,2 For 1,Codependent,Dynamic Duo,Package Deal','3,5,10,15,20','#3dd9ff,#0a6f8f'],
    ['Circles',['circles'],'Nine What?,My Eyes Are Fine,In The Vortex,In Circles,Dante','5,10,15,20,30','#ff9a3d,#a8400a'],
    ['Clicksync',['clicksync'],'Playing It By Ear,Rhythmic,Feeling It,Noteworthy,Metronome','5,10,25,35,50','#6fb6ff,#1b4fb0'],
    ['Fast-Paced',['fast-paced'],'Speedy,Accelerated,Fast And Furious,Express Lane,Speed Demon','5,10,25,35,50','#4ff0c4,#0b7a5c'],
    ['Timings',['timings'],'Punctual,Right On Time,99% Accuracy,Flawless,Frame Perfect','5,10,25,35,50','#d9dde3,#7b8592'],
    ['Chokepoints',['chokepoints'],'Blockage,Traffic Jam,Bottlenecked,Gridlocked,Heimlich Maneuver','5,10,25,35,50','#ff6b5a,#8f1d12'],
    ['Learny',['learny'],'A Learning Experience,Practice Mode,Studious,Scholarly,PhD','5,10,25,35,50','#9fd7ff,#3a76a8'],
    ['Memory',['memory'],'As A Reminder,Those Who Know,Focused,Trapped In Limbo,Mastermind','5,10,25,35,50','#5b8cff,#1c2f8a'],
    ['High CPS',['high cps'],'Rapid Fire,Alternator,Telly Bridger,Carpal Tunnel,Total Whiz','5,10,25,35,50','#ffd04d,#a36b00'],
    ['Gimmicky',['gimmicky'],'Discovery,Invention,Innovation,Breakthrough,Paradigm Shift','5,10,15,20,25','#a8f06b,#3f8f12'],
    ['Flow',['flow'],'The Rapids,Streamlined,Like A River,Raging Water,The Flood','5,10,25,35,50','#3fc4ff,#0a5a9e'],
    ['Slow-Paced',['slow-paced'],'Decelerating,Taking It Easy,No Rush,Slowpoke,True Tranquility','5,10,25,35,50','#9bd6b8,#3a7a5c'],
    ['Bossfight',['bossfight'],'Warrior,Gladiator,Duelist,Monster Hunter,Champion Of The Colosseum','3,5,10,15,20','#ff4d4d,#7a0b0b'],
    ['Mirror',['mirror'],'On The Flip Side,Reflective,Dizzying,Two-Faced,Take Me Back','3,5,10,15,20','#e8f4ff,#8aa5c2'],
    ['Nerve Control',['nerve control'],'Steady Hands,Nerves Of Steel,Cool As Ice,No Sweat,Ultimate Serenity','5,10,25,35,50','#8be9ff,#2a7f99'],
    ['Cube',['cube'],'Square One,Power Of Two,Power Of Three,Hypercubical,The Impossible Game','5,10,15,20,25','#ffcf3f,#b36b00'],
    ['Ship',['ship'],'Sailor,Navigator,Lieutenant,Captain,Admiral','5,10,25,35,50','#ff8a5c,#9a2f0f'],
    ['Ball',['ball'],'Bowling,Bouncy,Ball Pit,Ball Knowledge,Baller','3,5,10,15,20','#ff5e7e,#8f1530'],
    ['UFO',['ufo'],'Extraterrestrial,Area 51,Flappy Bird,Abducted,Alien Invasion','3,5,10,15,20','#7dff7a,#178f2a'],
    ['Wave',['wave'],'Cruising,Silver Surfer,Zigzag Trials,Waving With Npesta,Wave Carried','5,10,25,35,50','#40e0ff,#0b5f8f'],
    ['Robot',['robot'],'Digital,Cybernetic,Machine Learning,Neural Network,Artificial Intelligence','3,5,10,15,20','#b8c4d4,#4a5668'],
    ['Spider',['spider'],'Crawling,The Outback,Australian,Funnel Web,Arachnophilia','3,5,10,15,20','#e04040,#5e0a0a'],
    ['Old Swing',['old swing','swing'],'An Ancient Invention,Swing And A Miss,Home Run','5,10,15','#f2c879,#8f5f12'],
    ['New Swing',['new swing'],'Flip Flop,Playground,Switched Up','3,5,10','#ffe066,#a68400'],
    ['Duals',['duals','dual'],'Double Life,Double Down,Double Trouble,Double The Fun,Double Dasher','5,10,15,20,25','#4d7cff,#ff6a3d'],
    ['Overall',['overall'],'Well Rounded,Versatile,Jack Of All Trades,Ruler Of Everything,True Balance','5,10,25,35,50','#ff3d5a,#7a0a1c']
  ];
var TAGS = TAGROWS.map(function (r, i) { var names = r[2].split(","), nums = r[3].split(",").map(Number);
  return { k: "tg" + i, tag: r[0], match: r[1], t: tiersOf(names, nums), d: function (v) { return "Complete " + v + ' levels with the "' + r[0] + '" tag.'; } }; });

const ART = "/a/bdg/";
const gArt = (g, i) => ART + "g" + p2(g.row) + "_" + i + ".webp?v=2";
const sArt = (s) => ART + "s" + p2(SINGLE.indexOf(s)) + ".webp?v=2";
const tArt = (t, i) => ART + "t" + p2(+t.k.slice(2)) + "_" + i + ".webp?v=2";

const DEF = {};
SINGLE.forEach((s) => { DEF[s.k] = { sec: "s", s }; });
GLOBAL.forEach((G) => { DEF[G.k] = { sec: "g", g: G }; });
TAGS.forEach((t) => { DEF[t.k] = { sec: "t", t }; });
export function info(k, i) {
  const d = DEF[k]; if (!d) return null; i = i || 0;
  if (d.sec === "s") return { code: k, tier: 0, title: d.s.n, description: d.s.d, icon: sArt(d.s), section: "single" };
  const o = d.g || d.t, tr = o.t[i]; if (!tr) return null;
  return { code: k + ":" + i, tier: i, tiers: o.t.length, title: tr[0], description: o.d(tr[1]), icon: d.g ? gArt(d.g, i) : tArt(d.t, i), section: d.g ? "global" : "tags" };
}
/** every badge with all its tiers, for the admin panel */
export const catalog = () => Object.keys(DEF).map((k) => { const d = DEF[k], n = d.sec === "s" ? 1 : (d.g || d.t).t.length; return { code: k, section: info(k, 0).section, tiers: Array.from({ length: n }, (_, i) => { const x = info(k, i); return { title: x.title, description: x.description, icon: x.icon }; }) }; });
function tagsOf(l) {
  const out = []; if (!l) return out;
  (Array.isArray(l.tags) ? l.tags : String(l.tags || "").split(",")).forEach((t) => { t = low(t); if (t) out.push(t); });
  if (l.ver) out.push(low(l.ver)); if (l.size) out.push(low(l.size));
  return out;
}
const creatorsOf = (l) => (Array.isArray(l.creators) ? l.creators.map((c) => (typeof c === "string" ? c : c && c.name) || "") : String(l.creators || "").split(","));

// Things that are the same for every player.
// `posAt(level, time)`: the position a level had back then (history.js)
export function common({ levels, records, packs, board, team, grants, bounties, posAt }) {
  // AREDL lists the levels of a badge by position
  const L = [...levels].sort((a, b) => (a.rank || 1e9) - (b.rank || 1e9) || (low(a.name) < low(b.name) ? -1 : 1)), cl = L.filter((l) => l.mode !== "plat"), pl = L.filter((l) => l.mode === "plat");
  // positions go on from the main list to the legacy list; pending levels have none
  const ranks = (l) => { const o = {}; [...l.filter((x) => x.rank > 0), ...levels.filter((x) => l.includes(x) && x.legacy)].forEach((x, i) => { o[x.id] = i + 1; }); return o; }, cr = ranks(cl), pr = ranks(pl);
  const byId = new Map(L.map((l) => [String(l.id), l]));
  const lvl = (id) => byId.get(String(id)) || null;
  // "First Victor": who completed a level first; players with the very same time share it (AREDL, 12/27/2026)
  const first = {};
  records.forEach((r) => { const l = lvl(r.lvl), u = low(r.user); if (!l || u === low(l.verifier)) return; const at = +r.at || +r.ts || 0, f = first[r.lvl];
    if (!f || (at && f.at && at < f.at)) first[r.lvl] = { at, who: new Set([u]) }; else if (at && at === f.at) f.who.add(u); });
  const rank = {}; (board || []).forEach((b) => { if (b.rank) rank[low(b.name)] = b.rank; });
  const allTags = {}; cl.forEach((l) => { (Array.isArray(l.tags) ? l.tags : String(l.tags || "").split(",")).forEach((t) => { t = low(t); if (t && VERSION.indexOf(t) < 0 && LENGTH.indexOf(t) < 0) allTags[t] = 1; }); });
  // "Equilibrium": every NLW tier the list uses (at least 5, so one rated level is not enough)
  const tiers = [...new Set(L.map((l) => low(l.nlw)).filter(Boolean))];
  // "World Record": the fastest verified time on each platformer level, shared when it is the same
  const wr = {}; records.forEach((r) => { const l = lvl(r.lvl), t = +r.ct || 0; if (!l || l.mode !== "plat" || t <= 0 || r.cv === false) return; const b = wr[r.lvl], u = low(r.user), at = +r.at || 0; if (!b || t < b.t) wr[r.lvl] = { t, who: new Map([[u, at]]) }; else if (t === b.t) b.who.set(u, at); });
  const adm = {}; ["zzephyrgmd", "omni"].forEach((n) => { adm[n] = 1; });
  (team || []).forEach((t) => { if (t && /owner|admin|mod/i.test(t.role || "")) (t.names || []).forEach((n) => { adm[low(n)] = 1; }); });
  const P = (packs || []).map((k) => ({ name: k.name || "Pack", tier: PACKTIER.indexOf(k.tier) >= 0 ? k.tier : "iron", levels: (k.levels || []).filter((i) => !!lvl(i)) })).filter((k) => k.levels.length);
  const enjoy = (id) => { const l = lvl(id), e = l ? l.edel : null; return e === "" || e == null || !isFinite(+e) ? null : +e; }; // the level's EDEL rating
  return { L, R: records, lvl, cr, pr, first, rank, allTags: Object.keys(allTags), tiers, wr, P, adm, grants: grants || {}, bounties: bounties || [], enjoy, posAt: posAt || (() => 0) };
}

// Every badge for one player: { key: { tiers: [{ ok, at, x }] } }
export function compute(g, name) {
  const u = low(name), comp = {}, lvl = g.lvl;
  g.R.forEach((r) => { if (low(r.user) !== u || !lvl(r.lvl)) return; const at = +r.at || +r.ts || 0; if (!(r.lvl in comp) || (at && (!comp[r.lvl] || at < comp[r.lvl]))) comp[r.lvl] = at; });
  g.L.forEach((l) => { if (low(l.verifier) === u && !(l.id in comp)) comp[l.id] = 0; });
  const list = Object.keys(comp).map((id) => ({ id: lvl(id).id, at: comp[id], l: lvl(id) })).sort((a, b) => a.at - b.at);
  const nth = (arr, n) => (arr.length >= n ? arr[n - 1].at || 0 : 0);
  // v/n: how much the player has and how much the tier needs (AREDL's progress bar, e.g. 3/5)
  const counted = (arr, nums) => nums.map((n) => ({ ok: arr.length >= n, at: arr.length >= n ? nth(arr, n) : 0, v: Math.min(arr.length, n), n }));
  const out = {};
  const tagged = g.allTags.length > 0 && g.allTags.every((t) => list.some((x) => tagsOf(x.l).indexOf(t) >= 0));
  const letters = {}; list.forEach((x) => { const c = /[a-z]/i.exec(String(x.l.name || "")); if (c) letters[c[0].toUpperCase()] = 1; }); // the first letter in the name
  const fv = g.L.filter((l) => g.first[l.id] && g.first[l.id].who.has(u));
  const cre = g.L.filter((l) => low(l.publisher) === u || creatorsOf(l).some((c) => low(c) === u));
  const ver = g.L.filter((l) => low(l.verifier) === u);
  const eqN = Math.max(5, g.tiers.length), eqV = g.tiers.filter((t) => list.some((x) => low(x.l.nlw) === t)).length;
  const best = Object.values(g.wr).filter((w) => w.who.has(u)).map((w) => ({ at: w.who.get(u) })).sort((a, b) => a.at - b.at);
  const hi = list.filter((x) => { const e = g.enjoy(x.id); return e !== null && e >= 90; }), lo = list.filter((x) => { const e = g.enjoy(x.id); return e !== null && e <= 40; });
  const one = (ok, at, x, v, n) => ({ tiers: [{ ok: !!ok, at: ok ? at || 0 : 0, x: ok ? x || "" : "", v: ok ? n || 1 : Math.min(v || 0, (n || 1)), n: n || 1 }] });
  out.tagged = one(tagged, 0, "", g.allTags.filter((t) => list.some((x) => tagsOf(x.l).indexOf(t) >= 0)).length, g.allTags.length);
  out.alpha = one(Object.keys(letters).length === 26, 0, "", Object.keys(letters).length, 26);
  out.firstvic = one(fv.length, fv.reduce((m, l) => { const a = g.first[l.id].at; return a && (!m || a < m) ? a : m; }, 0), "Awarded for being the first Timmylist victor of " + fv.map((l) => l.name).join(", ") + ".");
  out.creator = one(cre.length, 0, "Awarded for creating/publishing " + cre.map((l) => l.name).join(", ") + ".");
  out.verifier = one(ver.length, 0, "Awarded for verifying " + ver.map((l) => l.name).join(", ") + ".");
  out.equil = one(eqV >= eqN, 0, "", eqV, eqN);
  out.fanfav = one(hi.length >= 3, nth(hi, 3), "", hi.length, 3);
  out.never = one(lo.length >= 3, nth(lo, 3), "", lo.length, 3);
  out.ambi = one(false);
  out.wr = one(best.length, best.length ? best[0].at : 0, "");
  const pk = g.P.map((p) => { const all = p.levels.every((id) => id in comp), ats = p.levels.map((id) => comp[id] || 0);
    return { p, ok: all, at: all && ats.every(Boolean) ? Math.max(...ats) : 0 }; }).filter((x) => x.ok).sort((a, b) => a.at - b.at);
  const bk = {}; g.bounties.forEach((b) => { const kd = b.kind || "bounty", at = b.done.get(u); if (at === undefined) return; (bk[kd] = bk[kd] || []).push({ at }); }); // done: who completed it, and when
  Object.keys(bk).forEach((kd) => bk[kd].sort((a, b) => a.at - b.at));
  const byPub = {}, at = new Map(g.L.map((l, i) => [l.id, i])), hardest = (a) => Math.min(...a.map((x) => at.get(x.id))); list.forEach((x) => { const p = low(x.l.publisher) || low(creatorsOf(x.l)[0]) || low(x.l.verifier); if (p) (byPub[p] = byPub[p] || []).push(x); });
  const fanArr = Object.values(byPub).sort((a, b) => b.length - a.length || hardest(a) - hardest(b))[0] || [], fanOf = fanArr.map((x) => at.get(x.id)).sort((a, b) => a - b).map((i) => g.L[i].name).join(", ");
  GLOBAL.forEach((G) => {
    const nums = G.t.map((t) => t[1]); let tiers;
    if (G.kind === "top" || G.kind === "ptop") {
      // AREDL: the position a level has now or the one it had when it was completed, whichever is higher; the badge names the hardest one
      const plat = G.kind === "ptop", rk = plat ? g.pr : g.cr, mine = list.filter((x) => (x.l.mode === "plat") === plat).map((x) => { const now = rk[x.id] || 0, then = g.posAt(x.l, x.at); return { ...x, best: Math.min(now || 1e9, then || 1e9), hard: now || then || 1e9 }; });
      tiers = nums.map((n) => { const q = mine.filter((x) => x.best <= n); if (!q.length) return { ok: false }; const h = [...q].sort((a, b) => a.hard - b.hard)[0]; // `mine` is in the order of completion
        return { ok: true, at: q[0].at || 0, x: "Awarded for completing " + h.l.name + (!plat && h.at ? " on " + new Date(h.at).toDateString() : "") + "." }; });
    } else if (G.kind === "count") tiers = counted(list, nums);
    else if (G.kind === "rank") { const r = g.rank[u] || 0; tiers = nums.map((n) => ({ ok: r > 0 && r <= n, at: 0 })); }
    else if (G.kind === "packs") tiers = counted(pk, nums);
    else if (G.kind === "ptier") tiers = nums.map((n) => { const q = pk.filter((x) => PACKTIER.indexOf(x.p.tier) >= n); return q.length ? { ok: true, at: q[0].at || 0 } : { ok: false }; });
    else if (G.kind.charAt(0) === "b") tiers = counted(bk[G.kind.slice(1)] || [], nums);
    else if (G.kind === "fan") tiers = counted(fanArr, nums).map((t) => (t.ok ? { ...t, x: "Awarded for completing " + fanOf + "." } : t));
    out[G.k] = { tiers };
  });
  TAGS.forEach((t) => { const arr = list.filter((x) => { const ts = tagsOf(x.l); return t.match.some((m) => ts.indexOf(m) >= 0); }); out[t.k] = { tiers: counted(arr, t.t.map((z) => z[1])) }; });
  const isAdm = !!g.adm[u], gv = g.grants[u] || {};
  Object.keys(out).forEach((k) => { out[k].tiers.forEach((t, i) => {
    if (t.ok) return;
    if (isAdm) { t.ok = true; t.at = 0; t.x = ""; t.v = t.n || 1; }
    else if (gv[k] && i <= (+gv[k].i || 0)) { t.ok = true; t.at = +gv[k].t || 0; t.v = t.n || 1; }
  }); });
  return out;
}
// { value, max } for AREDL's progress bar; tiers with no count (rank, top-N, pack tier) are 0/1 or 1/1
const prog = (t) => { const n = +t.n || 1; return { value: t.ok ? n : Math.max(0, Math.min(+t.v || 0, n)), max: n }; };
const top = (res) => { let t = -1; res.tiers.forEach((x, i) => { if (x.ok) t = i; }); return t; };
function parseKey(s) { const m = /^([a-z0-9_]+)(?::(\d+))?$/.exec(String(s || "")); return m && DEF[m[1]] ? { k: m[1], i: +(m[2] || 0) } : null; }

// The badge on someone's picture: the one they picked (if they have it), otherwise their best.
export function featured(res, picked) {
  const p = parseKey(picked);
  if (p && res[p.k] && res[p.k].tiers[p.i] && res[p.k].tiers[p.i].ok) return info(p.k, p.i);
  let best = null, bs = -1;
  GLOBAL.forEach((G, gi) => { const t = top(res[G.k]); if (t < 0) return; const s = 2 + (t + 1) / G.t.length - gi * 1e-3; if (s > bs) { bs = s; best = info(G.k, t); } });
  if (!best) SINGLE.some((s) => { if (res[s.k].tiers[0].ok) { best = info(s.k, 0); return true; } return false; });
  if (!best) TAGS.forEach((t, ti) => { const x = top(res[t.k]); if (x < 0) return; const s = (x + 1) / t.t.length - ti * 1e-3; if (s > bs) { bs = s; best = info(t.k, x); } });
  return best;
}

// Everything for the profile's Badges window, in AREDL's three sections.
export function allBadges(res) {
  const iso = (at) => (at ? new Date(at).toISOString() : null);
  const single = SINGLE.map((s) => { const t = res[s.k].tiers[0]; return Object.assign(info(s.k, 0), { unlocked: !!t.ok, unlocked_at: iso(t.at), earned_for: t.x || null, progress: prog(t) }); });
  const tiered = (arr) => arr.map((o) => ({ code: o.k, tiers: o.t.map((_, i) => { const t = res[o.k].tiers[i] || {}; return Object.assign(info(o.k, i), { unlocked: !!t.ok, unlocked_at: iso(t.at), earned_for: t.x || null, progress: prog(t) }); }) }));
  return { single, global: tiered(GLOBAL), tags: tiered(TAGS) };
}
