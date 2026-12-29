// AREDL's PartnerDialog: the window about a partner list (home page cards, and the IDL / EDEL / NLW / GDDL / SFH info icons on
// a level). Titles and text are AREDL's own (PartnerDialog-*.js).
import { Dialog } from "./SettingsDialog";
import INFO from "../lib/partnerInfo.json";

type Info = { title: string; lead: string; href: string; link: string; tail: string; extra?: { pre: string; href: string; link: string; tail: string } };
const link = (href: string, text: string) => <strong><a target="_blank" href={href} className="font-bold underline hover:text-primary transition-colors" rel="noreferrer">{text}</a></strong>;

const rest = (t: string) => (t.startsWith(" ") ? <>{" "}{t.slice(1)}</> : t);

export function PartnerDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const info = (INFO as Record<string, Info>)[id];
  return (
    <Dialog title={info ? info.title : "Unknown Partner"} className="max-w-2xl" subClass="py-4" onClose={onClose}
      sub={info ? <>{info.lead}{" "}{link(info.href, info.link)}{rest(info.tail)}{info.extra && <>{info.extra.pre}{" "}{link(info.extra.href, info.extra.link)}{info.extra.tail}</>}</> : "No information is available for this partner."}>
      {null}
    </Dialog>
  );
}
