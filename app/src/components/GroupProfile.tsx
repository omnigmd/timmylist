// AREDL's country and clan profile pages: the flag (or clan tag), totals and members on the left,
// the levels its players beat and made on the right.
import { ScrollArea } from "./ui/scroll";
import { VirtualList } from "./VirtualList";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Tooltip } from "radix-ui";
import { Link } from "@tanstack/react-router";
import { Crown, Smartphone } from "lucide-react";
import { get, type Badge, type LeaderboardEntry, type Level, type Record as Rec } from "../lib/api";
import { Flag, LevelRow, ListTabs, NO_ROWS, TabPanel, Tabs, UserChip, fmtDate, fmtTime, pointsText } from "./aredl";
import { cn } from "../lib/cn";
import { GroupPoints, PROFILE_TIP, Rankings } from "./ProfileParts";
import { VideoIcon } from "./VideoIcon";
import { Dialog } from "./SettingsDialog";
import { Avatar } from "./Avatar";
import { oneOf, useList, useUrl } from "../lib/url";
import { useAppForm } from "./useAppForm";
import { useStore } from "@tanstack/react-form";
import { usePageBackground } from "./Background";
import { ClanTool, MemberTool, MemberWindow } from "../lib/onPage";

/** One country or clan on one list (classic or platformer), as /api/v2/countries/{cc} and /clans/{tag} give it */
export type Group = {
  level_points: number;
  /** clans: role 2 leader, 1 vice-leader, 0 member, and the share of the clan's points they bring in */
  members: (LeaderboardEntry & { featured_badge?: Badge | null; role?: number; contributed_points?: number })[];
  completed: { level: { id: number | string; position: number | null; name: string; points: number }; first_by: string; is_verification: boolean; achieved_at: string | null; verifier: string | null; video_url: string | null; mobile?: boolean; completion_time?: number | null }[];
  /** the levels its players made, with those of its players; `publisher` only on country pages */
  created: { id: number | string; position: number | null; name: string; points: number; publisher: string | null; creators: string[] }[];
  ranks?: { points: number | null; count: number | null; hardest: number | null; level_points: number };
};

// AREDL's "Clan Records for X" / "Country Records for X" window: everyone in the group who beat the level, first one first
function GroupRecords({ kind, group, members, level, onClose }: { kind: "country" | "clan"; group: string; members: Set<string>; level: { id: number | string; name: string }; onClose: () => void }) {
  const [recs, setRecs] = useState<Rec[]>([]);
  useEffect(() => { get<Rec[]>("/levels/" + encodeURIComponent(String(level.id)) + "/records").then((r) => setRecs(r.filter((x) => members.has(x.submitted_by.name.toLowerCase())).sort((a, b) => (Date.parse(a.achieved_at || "") || 9e15) - (Date.parse(b.achieved_at || "") || 9e15))), () => {}); }, [level.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = recs.length;
  return (
    <Dialog noScroll className="w-2xl" title={<>{(kind === "clan" ? "Clan" : "Country") + " Records for "}{level.name}</>} onClose={onClose}
      sub={<>{n}{" member"}{n === 1 ? "" : "s"} {"of "}{group} {n === 1 ? "has" : "have"}{" completed this level."}</>}>
      <ScrollArea className="flex-1 mt-3">
        {recs.map((r) => (
          <div key={r.submitted_by.name} className="flex justify-between items-center">
            <div className="flex gap-x-1 items-center justify-start"><Flag cc={r.submitted_by.country} size="lg" /></div>
            <div className="flex flex-col flex-1"><UserChip name={r.submitted_by.name} className="py-0.5 px-1 ml-1 clamp-[text-xs-base-clamp] bg-transparent text-secondary-foreground" /></div>
            <div className="flex justify-end gap-2 items-center">
              {r.mobile && (
                <Tooltip.Root>
                  <Tooltip.Trigger asChild><Smartphone aria-label="Mobile" /></Tooltip.Trigger>
                  <Tooltip.Portal><Tooltip.Content sideOffset={4} className={PROFILE_TIP}>Mobile</Tooltip.Content></Tooltip.Portal>
                </Tooltip.Root>
              )}
              <p className="clamp-[text-xs-base-clamp] text-secondary-light leading-none mb-1 ml-2">{r.completion_time ? fmtTime(r.completion_time) : fmtDate(r.achieved_at)}</p>
              {r.video_url && <a href={r.video_url} target="_blank" rel="noopener noreferrer" aria-label="Open completion video"><VideoIcon url={r.video_url} className="w-13 h-11 hover:scale-105 transition-transform" /></a>}
            </div>
          </div>
        ))}
      </ScrollArea>
    </Dialog>
  );
}

export function GroupProfile({ head, title, sub, classic, platformer, levels, kind, foot, groupName, editTag }: { /** the plain name of the country or clan */ groupName: string; /** the clan's tag, when this person may edit the clan */ editTag?: string; head: ReactNode; title: ReactNode; sub?: ReactNode; classic: Group; platformer: Group; levels: Level[]; kind: "country" | "clan"; foot?: ReactNode }) {
  const [tab, setTab] = useUrl<"completed" | "created">("tab", "completed", oneOf<"completed" | "created">("completed", "created"));
  const [mode, setMode] = useList();
  const group = mode === "platformer" ? platformer : classic; // like AREDL, both lists are there and the page shows the chosen one
  const lv = (id: number | string) => levels.find((l) => String(l.id) === String(id));
  const legacy = (id: number | string) => !!lv(id)?.legacy;
  const total = (g: Group) => g.completed.filter((c) => !legacy(c.level.id)).length; // legacy levels are listed but not counted
  const members = useMemo(() => new Set(group.members.map((m) => m.name.toLowerCase())), [group]);
  // the group's first record on the level
  const by1 = (c: Group["completed"][number]) => ({ label: c.is_verification ? "Verified by:" : "First completed by:", name: c.first_by });
  const done = group.completed, made = group.created;
  // AREDL shows the group's hardest level, faded, as the page background
  usePageBackground(done[0] ? lv(done[0].level.id)?.thumbnail : null);
  const [rec, setRec] = useState<{ id: number | string; name: string } | null>(null), [member, setMember] = useState<string | null>(); // whose window the staff has open
  return (
    <main className="h-full flex justify-center">
      <div className="flex flex-col items-center gap-4 w-full h-full bg-background-dark rounded-2xl py-4">
        <div className="flex flex-col lg:flex-row w-full justify-center items-center lg:items-start lg:justify-start">
          <div className="flex flex-col w-full lg:w-2/6 lg:px-2">
            <ScrollArea className="lg:p-4 lg:h-[calc(100vh-150px)]">
                <div className="flex flex-col items-center text-center w-full">
                  {head}
                  <div className={"flex items-center justify-center gap-2 " + (kind === "clan" ? "mb-1" : "mb-2")}>
                    <p className={"clamp-[text-2xl-4xl-clamp] lg:clamp-[text-2xl-3xl-clamp] font-medium text-secondary-foreground " + (kind === "clan" ? "leading-[1.5!important]" : "leading-[1!important]")}>{title}</p>
                    {editTag && <ClanTool key={editTag} tag={editTag} />}
                  </div>
                </div>
                {sub}
                <ListTabs className="w-10/12 mx-auto" size="md" counts={[total(classic), total(platformer)]} value={mode} onChange={setMode} />
                <div className="flex justify-evenly items-center mt-6"><GroupPoints label="Level Points" value={group.ranks?.level_points ?? group.level_points} /></div>
                <Rankings title={kind === "clan" ? "Clan Rankings" : "Rankings"} icon="globalRank" rows={[["Points Rank", group.ranks?.points], ["Timmy Count Rank", group.ranks?.count], ["Hardest Level Rank", group.ranks?.hardest]]} />
                {kind === "clan" && (
                  <>
                    <h2 className="clamp-[text-2xl-4xl-clamp] lg:clamp-[text-lg-2xl-clamp] font-semibold uppercase text-center my-4">Members ({group.members.length})</h2>
                    <div className="flex w-full flex-wrap justify-center gap-x-8 gap-y-4 pr-4">
                      {group.members.map((m) => (
                        <Link key={m.name} to="/profile/user/$name" params={{ name: m.name }} className="inline-flex items-center flex-none hover:scale-105 transition-transform cursor-pointer p-2 rounded-lg">
                          <Avatar name={m.name} badge={m.featured_badge} className="size-10" />
                          <div className="ml-4">
                            <div className="flex items-center gap-2">
                              {m.role === 2 ? <Crown color="hsl(var(--primary))" fill="hsl(var(--primary))" aria-label="Leader" /> : m.role === 1 ? <Crown color="hsl(var(--primary))" aria-label="Vice-leader" /> : null}
                              <p className="truncate text-xl ">{m.name}</p>
                            </div>
                            <p className="text-md text-gray-500">{(m.contributed_points ?? 0) > 0 ? "+" + Math.round(m.contributed_points! * 10) / 10 + " points" : ""}</p>
                          </div>
                          {editTag && <MemberTool tag={editTag} name={m.name} onOpen={() => setMember(m.name)} />}
                        </Link>
                      ))}
                    </div>
                    {editTag && member !== undefined && <MemberWindow tag={editTag} name={member} onClose={() => setMember(null)} />}
                  </>
                )}
                {foot}
              </ScrollArea>
          </div>
          <section className="w-full p-2 lg:px-8 lg:w-4/6 text-justify">
            <Tabs size="sm" tabs={[{ value: "completed", label: "Completed (" + total(group) + ")" }, { value: "created", label: "Created (" + made.length + ")" }]} value={tab} onChange={setTab}>
              <TabPanel value="completed" className="w-full h-[calc(100vh-240px)]">
                {done.length ? (
                  <RowTable enableSearch enableSort data={done.map((c) => ({
                    key: String(c.level.id), search: [c.level.name, by1(c).name], date: c.achieved_at,
                    row: <LevelRow id={c.level.id} position={c.level.position} name={c.level.name} sub={[pointsText(c.level.position, c.level.points, legacy(c.level.id)), c.completion_time ? "Time: " + fmtTime(c.completion_time) : fmtDate(c.achieved_at)].filter(Boolean).join(" | ")} thumb={lv(c.level.id)?.thumbnail} grey={legacy(c.level.id)} mobile={c.mobile} video={c.video_url} onClick={() => setRec(c.level)} by={by1(c)} />,
                  }))} />
                ) : <p className={NO_ROWS}>No players in this {kind === "clan" ? "clan" : "country"} have any records.</p>}
              </TabPanel>
              <TabPanel value="created" className="w-full h-[calc(100vh-240px)]">
                {made.length ? (
                  <RowTable enableSearch data={made.map((l) => ({ key: String(l.id), search: [l.name, l.publisher, ...l.creators], row: <LevelRow id={l.id} position={l.position} name={l.name} sub="" thumb={lv(l.id)?.thumbnail} grey={legacy(l.id)} people={l} /> }))} />
                ) : <p className={NO_ROWS}>{kind === "clan" ? "No players in this clan have published or created any Timmy levels." : "No players in this country have created or published any Timmy levels."}</p>}
              </TabPanel>
            </Tabs>
            {rec && <GroupRecords kind={kind} group={groupName} members={members} level={rec} onClose={() => setRec(null)} />}
          </section>
        </div>
      </div>
    </main>
  );
}

/** one row of the table, the names a search looks through, and the date it is sorted by */
export type TableRow = { key: string; row: ReactNode; search?: (string | null | undefined)[]; date?: string | null };
const TABLE = { search: null as string | null, sort: "Rank" as string | null, reverse: false as boolean | null };
// AREDL's table of rows (TableWithThumbnails): the search and sort bar slides open when you hover the top and stays while it is in use
export function RowTable({ data, enableSearch, enableSort }: { data: TableRow[]; enableSearch?: boolean; enableSort?: boolean }) {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null), [sortOpen, setSortOpen] = useState(false), [reverseOpen, setReverseOpen] = useState(false);
  const form = useAppForm({ defaultValues: TABLE });
  const { search, sort, reverse } = useStore(form.store, (s) => s.values);
  const find = (search || "").trim().toLowerCase(), found = find ? data.filter((d) => d.search?.some((n) => n?.toLowerCase().includes(find))) : [...data];
  // by rank: the main list, then legacy, then pending levels; by date: the newest first and rows without a date last
  const when = (d: TableRow) => Date.parse(d.date || "") || 0;
  if (sort === "Date") found.sort((a, b) => (when(a) && when(b) ? when(b) - when(a) : (when(b) ? 1 : 0) - (when(a) ? 1 : 0)));
  if (reverse) found.reverse();
  return (
    <ScrollArea viewportRef={setScroller} className="h-full min-h-0 w-full">
      {enableSearch && (
        <div className="group relative z-10 px-2 shrink-0">
          <div className="absolute inset-x-0 top-0 h-8 z-0" />
          <div className={cn("pt-2 mb-2 relative z-10 overflow-hidden max-h-0 opacity-0 transition-all duration-300 ease-in-out group-hover:max-h-16 group-hover:opacity-100 focus-within:max-h-16 focus-within:opacity-100", (search || sortOpen || reverseOpen) && "max-h-16 opacity-100")}>
            <div className="flex gap-2 justify-start">
              <form.AppField name="search">{(field) => <field.SearchField hideLabelAndErrors wrapperClassname="hover:bg-transparent" />}</form.AppField>
              {enableSort && (
                <>
                  <form.AppField name="sort">{(field) => <field.DropdownField placeholder="Sort by" hideLabelAndErrors options={["Rank", "Date"]} classname="w-fit bg-background-dark hover:bg-background-dark rounded-xl" dropdownOpen={sortOpen} setDropdownOpen={setSortOpen} preventCloseAutoFocus />}</form.AppField>
                  <form.AppField name="reverse">{(field) => <field.DropdownBooleanField placeholder="Reverse" hideLabelAndErrors optionEnabled="Ascending" optionDisabled="Descending" classname="w-fit bg-background-darker hover:bg-background-darker rounded-xl" dropdownOpen={reverseOpen} setDropdownOpen={setReverseOpen} preventCloseAutoFocus />}</form.AppField>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {!found.length && <p className={NO_ROWS}>No results found.</p>}
      <VirtualList items={found} estimateSize={() => 100} renderItem={(d) => d.row} overscan={10} getItemKey={(i) => found[i].key} className="min-h-0 flex-1 w-full" scrollElement={scroller} />
    </ScrollArea>
  );
}
