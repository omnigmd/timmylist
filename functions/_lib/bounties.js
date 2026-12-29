// The Bounty Board (approved/cfg_bounties { list }): one entry is
//   { id, kind: bounty | weekly | monthly | event, diff: easy | medium | hard, lvl, ts (start), until (end, 0: none), goal (0: none), hg (only the staff see the goal), by, dated }
// AREDL's rule, for every bounty that was posted or edited on the board itself (`dated`): a completion counts when it was made between the start and the end,
// and with a goal the bounty closes once that many people have done it. Bounties from before that keep every completion of their level.
const low = (s) => String(s == null ? "" : s).toLowerCase(), day = (t) => Math.floor(t / 864e5);

/** { done: the records that count, first one first, end: when it ended or ends (0: no end) }, or null when its level is no longer on the list */
export function bountyState(M, b) {
  const L = M.lvById.get(b.lvl) || M.lvById.get(Number(b.lvl)); if (!L) return null;
  let done = M.BASE.filter((r) => low(r.user) !== low(L.verifier) && (M.lvById.get(r.lvl) || {}).id === L.id), end = +b.until || 0;
  if (b.dated) {
    const start = +b.ts || 0, goal = +b.goal || 0;
    // a submission counts from when it was sent in; dates without a time count for the whole day
    const when = (r) => +r.sa || +r.at || 0, after = (t) => t >= start || day(t) === day(start), before = (t) => !end || t <= end || day(t) === day(end);
    done = done.filter((r) => { const t = when(r); return t > 0 && after(t) && before(t); }).sort((a, b2) => when(a) - when(b2));
    if (goal > 0 && done.length >= goal) { done = done.slice(0, goal); const last = Math.max(...done.map((r) => Math.max(when(r), +r.cr || 0))); end = end ? Math.min(end, last) : last; }
  }
  return { level: L, done, end };
}
