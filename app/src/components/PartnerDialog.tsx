// AREDL's PartnerDialog: the window about a partner list (home page cards, and the EDEL / NLW / GDDL info icons on
// a level). Titles and text are AREDL's own (PartnerDialog-*.js).
import { Dialog } from "./SettingsDialog";
import INFO from "../lib/partnerInfo.json";
import { PARTNERS } from "../lib/partners";

type Info = { title: string; lead: string; href: string; link: string; tail: string; extra?: { pre: string; href: string; link: string; tail: string } };
const A_CLS = "font-bold underline hover:text-primary transition-colors";
const link = (href: string, text: string) => <strong><a target="_blank" href={href} className={A_CLS} rel="noreferrer">{text}</a></strong>;

export function PartnerDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const info = (INFO as Record<string, Info>)[id];
  if (info) {
    return (
      <Dialog title={info.title} width="w-[90vw] max-w-2xl" subClass="text-sm text-muted-foreground py-4" onClose={onClose}
        sub={<>{info.lead}{" "}{link(info.href, info.link)}{info.tail}{info.extra && <>{info.extra.pre}{" "}{link(info.extra.href, info.extra.link)}{info.extra.tail}</>}</>}>
        {null}
      </Dialog>
    );
  }
  // partners AREDL itself doesn't list (the AREDL card on Timmylist) use our own text, in the same window
  const p = PARTNERS.find((x) => x.short === id);
  return (
    <Dialog title={p ? p.name : "Unknown Partner"} width="w-[90vw] max-w-2xl" subClass="text-sm text-muted-foreground py-4" onClose={onClose}
      sub={p ? <>{p.about.replace(/\s*their website!?$/, "")}{" "}{link(p.url, "their website")}!</> : "No information is available for this partner."}>
      {null}
    </Dialog>
  );
}
